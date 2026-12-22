"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { MIUDOS, MOTIVOS, type Feedback, type Look, type Motivo, type Peca } from "@/lib/tipos";

const VOTOS: [Feedback, string][] = [["curti", "Curti"], ["nada_a_ver", "Nada a ver"], ["usei", "Usei hoje"]];

type Props = { look: Look; pecas: Peca[]; fotos: Record<string, string>; aoVotar: (m: Pick<Look, "feedback" | "motivo_feedback">) => void; recarregar: () => void };

export default function CartaoLook({ look, pecas, fotos, aoVotar, recarregar }: Props) {
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const tenis = pecas.find((p) => p.id === look.tenis_id);
  const roupas = look.pecas.map((id) => pecas.find((p) => p.id === id)).filter((p): p is Peca => !!p);
  const de = (...c: string[]) => roupas.filter((p) => c.includes(p.categoria));
  const esquerda: [Peca, number][] = [
    ...de("bone").map((p) => [p, 1] as [Peca, number]),
    ...de("jaqueta", "moletom", "camisa", "camiseta").map((p) => [p, 2.4] as [Peca, number]),
  ];
  const direita: [Peca, number][] = [
    ...de("calca", "shorts").map((p) => [p, 3] as [Peca, number]),
  ];

  const miudos = de(...MIUDOS);

  async function votar(f: Feedback) {
    const novo = look.feedback === f ? null : f;
    setIndo(true); setErro("");
    const { error } = await supabase.from("looks").update({ feedback: novo, motivo_feedback: null }).eq("id", look.id);
    if (!error && novo === "usei") {
      const hoje = new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD no fuso da pessoa
      await supabase.from("pecas").update({ ultimo_uso: hoje }).in("id", [look.tenis_id, ...look.pecas]);
      recarregar();
    }
    setIndo(false);
    if (error) setErro("Não deu para salvar sua resposta. Tente de novo.");
    else aoVotar({ feedback: novo, motivo_feedback: null });
  }
  async function explicar(m: Motivo) {
    setErro("");
    const { error } = await supabase.from("looks").update({ motivo_feedback: m }).eq("id", look.id);
    if (error) setErro("Não deu para salvar o motivo. Tente de novo.");
    else aoVotar({ feedback: "nada_a_ver", motivo_feedback: m });
  }

  const foto = ([p, peso]: [Peca, number]) => (
    <div key={p.id} style={{ flex: peso }}>{fotos[p.id] && <img src={fotos[p.id]} alt={p.nome} />}</div>
  );
  return (
    <article className="look">
      <div className="chao"><div className="coluna">{esquerda.map(foto)}</div><div className="coluna">
        {direita.map(foto)}
        {miudos.length > 0 && <div className="miudos">{miudos.map((p) => foto([p, 1]))}</div>}
        {tenis && foto([tenis, 1.5])}
      </div></div>
      <div className="info">
        <h2>{look.titulo}</h2>
        <p>{look.motivo}</p>
        <ul>{[...roupas, ...(tenis ? [tenis] : [])].map((p) => <li key={p.id}>{p.nome}</li>)}</ul>
        {look.feedback === "nada_a_ver" && (
          <fieldset><legend>O que não rolou?</legend><div className="linha">
            {(Object.keys(MOTIVOS) as Motivo[]).map((m) => (
              <label className="op" key={m}><input type="radio" name={`motivo-${look.id}`} checked={look.motivo_feedback === m} onChange={() => explicar(m)} /><span>{MOTIVOS[m]}</span></label>
            ))}</div></fieldset>
        )}
        {erro && <p className="aviso erro" role="alert">{erro}</p>}
      </div>
      <div className="votos">
        {VOTOS.map(([v, r]) => <button key={v} disabled={indo} aria-pressed={look.feedback === v} onClick={() => votar(v)}>{r}</button>)}
      </div>
    </article>
  );
}
