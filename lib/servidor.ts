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

type Tarefa = "leitura" | "looks";

// Em ordem de preferência. Se um estiver lotado, passa para o próximo e depois recomeça a lista.
const MODELOS: Record<Tarefa, { modelo: string; raciocinio: string }[]> = {
  leitura: [
    { modelo: "gemini-3.5-flash-lite", raciocinio: "minimal" },
    { modelo: "gemini-3.1-flash-lite", raciocinio: "minimal" },
    { modelo: "gemini-3.8-flash", raciocinio: "low" },
  ],
  looks: [
    { modelo: "gemini-3.8-flash", raciocinio: "low" },
    { modelo: "gemini-3.5-flash-lite", raciocinio: "low" },
    { modelo: "gemini-3.6-flash", raciocinio: "low" },
  ],
};
const TOTAL_MS = 52_000; // a função da Vercel tem 60 s
const POR_TENTATIVA_MS = 18_000;
const RODADAS = 3;

/** Pede ao Gemini uma resposta em JSON que siga o schema. */
export async function gemini<T>(tarefa: Tarefa, partes: Parte[], schema: object): Promise<{ dados: T; modelo: string; tentativas: number; ms: number }> {
  const chave = process.env.GEMINI_API_KEY?.trim();
  if (!chave) throw new ErroApi(503, "Falta configurar a chave GEMINI_API_KEY na Vercel e publicar de novo.");
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  const LOTADO = "A IA do Google está sobrecarregada agora. Espere um minuto e tente de novo.";
  let ultimo = new ErroApi(503, LOTADO);
  const comeco = Date.now();
  const tentativas = Array.from({ length: RODADAS }, () => MODELOS[tarefa]).flat();

  for (const [i, { modelo, raciocinio }] of tentativas.entries()) {
    if (i && i % MODELOS[tarefa].length === 0) await new Promise((ok) => setTimeout(ok, 1500));
    const resta = TOTAL_MS - (Date.now() - comeco);
    if (resta < 3000) break;
    const inicio = Date.now();
    const sinal = AbortSignal.timeout(Math.min(POR_TENTATIVA_MS, resta));
    const registrar = (resultado: string) => console.log(`gemini ${tarefa} ${modelo} ${Date.now() - inicio}ms ${resultado}`);
    try {
      const r = await fetch(`${base}/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({
          contents: [{ role: "user", parts: partes }],
          generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, thinkingConfig: { thinkingLevel: raciocinio } },
        }),
        signal: sinal,
      });
      if (!r.ok) {
        registrar(`${r.status}: ${(await r.text()).slice(0, 500)}`);
        if (r.status === 401 || r.status === 403) throw new ErroApi(502, "O Google recusou a chave. Confira a GEMINI_API_KEY na Vercel.");
        ultimo = r.status === 429 ? new ErroApi(429, "O Google limitou as chamadas da sua chave agora. Espere um minuto e tente de novo.")
          : r.status === 400 ? new ErroApi(502, "O Google não aceitou o pedido. Confira a GEMINI_API_KEY na Vercel.")
          : new ErroApi(503, LOTADO);
        continue;
      }
      const json = await r.json();
      const texto = (json.candidates?.[0]?.content?.parts ?? [])
        .filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
      const dados = JSON.parse(texto) as T;
      registrar("ok");
      return { dados, modelo, tentativas: i + 1, ms: Date.now() - comeco };
    } catch (e) {
      if (e instanceof ErroApi) throw e;
      const demorou = sinal.aborted;
      registrar(demorou ? "passou do tempo" : `falhou: ${e}`);
      ultimo = demorou ? new ErroApi(504, "A IA demorou demais para responder. Tente de novo.")
        : e instanceof SyntaxError ? new ErroApi(502, "A IA respondeu fora do formato. Tente de novo.")
        : new ErroApi(502, "Não deu para falar com a IA agora. Tente de novo.");
    }
  }
  throw ultimo;
}
