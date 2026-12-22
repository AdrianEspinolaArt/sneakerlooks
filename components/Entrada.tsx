"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

const ERROS: Record<string, string> = {
  invalid_credentials: "E-mail ou senha não conferem.",
  email_not_confirmed: "Confirme seu e-mail pelo link que enviamos e entre de novo.",
  user_already_exists: "Esse e-mail já tem conta. Use Entrar.",
  weak_password: "Use uma senha mais forte, com pelo menos 8 caracteres.",
  email_address_not_authorized: "O envio de e-mail ainda não está liberado para esse endereço.",
  over_email_send_rate_limit: "Muitos e-mails enviados agora. Tente de novo mais tarde.",
};

export default function Entrada() {
  const [nova, setNova] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);
  const [indo, setIndo] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const dados = { email: String(f.get("email")), password: String(f.get("senha")) };
    setIndo(true); setAviso(null);
    const { data, error } = nova
      ? await supabase.auth.signUp({ ...dados, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithPassword(dados);
    setIndo(false);
    if (error) setAviso({ erro: true, texto: ERROS[error.code ?? ""] ?? "Não deu para entrar agora. Tente de novo." });
    else if (nova && !data.session) { setNova(false); setAviso({ erro: false, texto: "Conta criada. Abra o link que enviamos por e-mail e depois entre aqui." }); }
  }

  return (
    <main className="entrada">
      <span className="marca">SneakerLooks</span>
      <h1>Escolha o tênis. O resto sai do seu armário.</h1>
      <form className="pilha" onSubmit={enviar}>
        <label className="campo">E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <label className="campo">Senha<input name="senha" type="password" minLength={nova ? 8 : undefined} autoComplete={nova ? "new-password" : "current-password"} required /></label>
        {aviso && <p className={`aviso ${aviso.erro ? "erro" : ""}`} role="alert">{aviso.texto}</p>}
        <button className="btn" disabled={indo}>{indo ? "Aguarde..." : nova ? "Criar conta" : "Entrar"}</button>
      </form>
      <button className="texto" onClick={() => { setNova(!nova); setAviso(null); }}>{nova ? "Já tenho conta" : "Criar uma conta"}</button>
    </main>
  );
}
