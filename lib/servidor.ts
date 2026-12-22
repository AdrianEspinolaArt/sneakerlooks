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

// O primeiro responde; o segundo entra se o primeiro demorar ou falhar.
const MODELOS: Record<Tarefa, { modelo: string; raciocinio: string }[]> = {
  leitura: [{ modelo: "gemini-3.5-flash-lite", raciocinio: "minimal" }, { modelo: "gemini-3.6-flash", raciocinio: "minimal" }],
  looks: [{ modelo: "gemini-3.6-flash", raciocinio: "low" }, { modelo: "gemini-3.5-flash-lite", raciocinio: "low" }],
};
const ESPERA_MS = 24_000; // duas tentativas cabem nos 60 s da função

/** Pede ao Gemini uma resposta em JSON que siga o schema. */
export async function gemini<T>(tarefa: Tarefa, partes: Parte[], schema: object): Promise<{ dados: T; modelo: string; ms: number }> {
  const chave = process.env.GEMINI_API_KEY?.trim();
  if (!chave) throw new ErroApi(503, "Falta configurar a chave GEMINI_API_KEY na Vercel e publicar de novo.");
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  let ultimo = new ErroApi(502, "A IA está fora do ar agora. Tente de novo em instantes.");

  for (const { modelo, raciocinio } of MODELOS[tarefa]) {
    const inicio = Date.now();
    const sinal = AbortSignal.timeout(ESPERA_MS);
    const pedir = (formato: object) =>
      fetch(`${base}/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({
          contents: [{ role: "user", parts: partes }],
          generationConfig: { ...formato, thinkingConfig: { thinkingLevel: raciocinio } },
        }),
        signal: sinal,
      });
    const registrar = (resultado: string) => console.log(`gemini ${tarefa} ${modelo} ${Date.now() - inicio}ms ${resultado}`);
    try {
      let r = await pedir({ responseFormat: { text: { mimeType: "application/json", schema } } });
      if (r.status === 400) {
        registrar(`400 no formato novo: ${(await r.text()).slice(0, 300)}`);
        r = await pedir({ responseMimeType: "application/json", responseJsonSchema: schema });
      }
      if (!r.ok) {
        registrar(`${r.status}: ${(await r.text()).slice(0, 500)}`);
        ultimo = r.status === 429 ? new ErroApi(429, "O Google limitou as chamadas da sua chave agora. Espere um minuto e tente de novo.")
          : [400, 401, 403].includes(r.status) ? new ErroApi(502, "O Google recusou o pedido. Confira a GEMINI_API_KEY na Vercel.")
          : new ErroApi(502, "A IA está fora do ar agora. Tente de novo em instantes.");
        continue;
      }
      const json = await r.json();
      const texto = (json.candidates?.[0]?.content?.parts ?? [])
        .filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
      const dados = JSON.parse(texto) as T;
      registrar("ok");
      return { dados, modelo, ms: Date.now() - inicio };
    } catch (e) {
      const demorou = sinal.aborted;
      registrar(demorou ? "passou do tempo" : `falhou: ${e}`);
      ultimo = demorou ? new ErroApi(504, "A IA demorou demais para responder. Tente de novo.")
        : e instanceof SyntaxError ? new ErroApi(502, "A IA respondeu fora do formato. Tente de novo.")
        : new ErroApi(502, "Não deu para falar com a IA agora. Tente de novo.");
    }
  }
  throw ultimo;
}
