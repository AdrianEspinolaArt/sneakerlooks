import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase";

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

/** Confere o login e devolve um cliente que age como a própria pessoa, então o RLS continua valendo. */
export async function autenticar(req: Request): Promise<SupabaseClient> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) throw new ErroApi(401, "Entre na sua conta para continuar.");
  const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ErroApi(401, "Seu login expirou. Entre de novo.");
  return db;
}

export async function gastarCota(db: SupabaseClient) {
  const { data, error } = await db.rpc("consumir_ia");
  if (error) throw new ErroApi(500, "Não deu para conferir o limite de uso. Tente de novo.");
  if (!data) throw new ErroApi(429, "O limite de IA de hoje acabou. Amanhã ele volta ao normal.");
}

export function responderErro(e: unknown) {
  if (e instanceof ErroApi) return Response.json({ erro: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ erro: "Algo falhou no servidor. Tente de novo." }, { status: 500 });
}

type Parte = { text: string } | { inlineData: { mimeType: string; data: string } };

/** Pede ao Gemini uma resposta em JSON que siga o schema. */
export async function gemini<T>(partes: Parte[], schema: object): Promise<T> {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) throw new ErroApi(503, "Falta configurar a chave GEMINI_API_KEY na Vercel e publicar de novo.");
  const modelo = process.env.GEMINI_MODEL || "gemini-3.6-flash";
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";

  const pedir = (generationConfig: object) =>
    fetch(`${base}/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({ contents: [{ role: "user", parts: partes }], generationConfig }),
      signal: AbortSignal.timeout(50_000),
    });

  let r: Response;
  try {
    r = await pedir({ responseFormat: { text: { mimeType: "application/json", schema } } });
    // Modelos mais antigos só aceitam o formato anterior de saída estruturada.
    if (r.status === 400) r = await pedir({ responseMimeType: "application/json", responseJsonSchema: schema });
  } catch {
    throw new ErroApi(504, "A IA demorou demais para responder. Tente de novo.");
  }
  if (!r.ok) {
    console.error("gemini", r.status, (await r.text()).slice(0, 600));
    if (r.status === 429) throw new ErroApi(429, "O Google limitou as chamadas agora. Espere um minuto e tente de novo.");
    if ([400, 401, 403].includes(r.status)) throw new ErroApi(502, "O Google recusou o pedido. Confira a GEMINI_API_KEY na Vercel.");
    throw new ErroApi(502, "A IA está fora do ar agora. Tente de novo em instantes.");
  }
  const json = await r.json();
  const texto = (json.candidates?.[0]?.content?.parts ?? [])
    .filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
  try { return JSON.parse(texto) as T; }
  catch { throw new ErroApi(502, "A IA respondeu fora do formato. Tente de novo."); }
}
