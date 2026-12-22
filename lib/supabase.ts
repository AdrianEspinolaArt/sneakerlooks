import { createClient } from "@supabase/supabase-js";

// URL e chave publicável são públicas por natureza: quem protege os dados é o RLS do banco.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://abrjhwaunanxruptrgwz.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "sb_publishable_wgo0Ll0RJbPFQu6_0lIs2g_XVCGsPyl";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/** Chama a nossa API com o login da pessoa. Lança Error com mensagem pronta para a tela. */
export async function chamarApi<T>(rota: string, corpo: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const r = await fetch(rota, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(corpo),
  });
  const json = await r.json().catch(() => null);
  if (!r.ok) throw new Error(json?.erro ?? "O servidor não respondeu. Tente de novo.");
  return json as T;
}
