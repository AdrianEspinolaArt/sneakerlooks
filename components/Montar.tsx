"use client";
import { useRef, useState } from "react";
import { chamarApi } from "@/lib/supabase";
import { CLIMAS, diasParada, OCASIOES, PARTE_DE_BAIXO, PARTE_DE_CIMA, type Look, type Peca } from "@/lib/tipos";
import CartaoLook from "./CartaoLook";
import Opcoes from "./Opcoes";

type Props = { pecas: Peca[]; fotos: Record<string, string>; recarregar: () => void; adicionar: () => void };
const NOME_CLIMA = { calor: "Calor", ameno: "Ameno", frio: "Frio" };

export function tempoParada(p: Peca) {
  const d = diasParada(p);
  if (!p.ultimo_uso) return "Ainda não usado";
  return d === 0 ? "Usado hoje" : d === 1 ? "Usado ontem" : `Parado há ${d} dias`;
}

export default function Montar({ pecas, fotos, recarregar, adicionar }: Props) {
  const tenis = pecas.filter((p) => p.categoria === "tenis");
  const [id, setId] = useState(tenis[0]?.id);
  const [ocasiao, setOcasiao] = useState<(typeof OCASIOES)[number]>(() => ([0, 6].includes(new Date().getDay()) ? "Rolê" : "Trabalho"));
  const [clima, setClima] = useState<(typeof CLIMAS)[number]>("ameno");
  const [looks, setLooks] = useState<Look[]>([]);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");
  const resultado = useRef<HTMLElement>(null);
  const atual = tenis.find((t) => t.id === id) ?? tenis[0];

  if (!atual) return (
    <div className="pilha">
      <h1>Tudo começa no tênis</h1>
      <p>Cadastre um tênis, uma parte de cima e uma calça ou shorts. Com isso já dá para montar o primeiro look.</p>
      <div><button className="btn" onClick={adicionar}>Adicionar peças</button></div>
    </div>
  );
  const falta = !pecas.some((p) => PARTE_DE_CIMA.includes(p.categoria)) ? "uma parte de cima"
    : !pecas.some((p) => PARTE_DE_BAIXO.includes(p.categoria)) ? "uma calça ou shorts" : "";

  async function montar() {
    setIndo(true); setErro("");
    try {
      const r = await chamarApi<{ looks: Look[] }>("/api/looks", { tenis_id: atual.id, ocasiao, clima });
      setLooks(r.looks);
      requestAnimationFrame(() => resultado.current?.scrollIntoView({ behavior: "smooth" }));
    } catch (e) { setErro((e as Error).message); }
    setIndo(false);
  }

  return (
    <div className="pilha" style={{ gap: "1.6rem" }}>
      <h1>Qual tênis vai hoje?</h1>
      <section className="palco" aria-label="Seus tênis">
        <div className="trilho">
          {tenis.map((t) => (
            <button key={t.id} aria-pressed={t.id === atual.id} aria-label={t.nome}
              onClick={(e) => { setId(t.id); e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}>
              {fotos[t.id] && <img src={fotos[t.id]} alt="" />}
            </button>
          ))}
        </div>
        <div className="etiqueta">
          <div><h2>{atual.nome}</h2><p>{tempoParada(atual)}</p></div>
          <p className="conta">{tenis.indexOf(atual) + 1} de {tenis.length}</p>
        </div>
      </section>
      <Opcoes titulo="Para onde" valor={ocasiao} mudar={setOcasiao} opcoes={OCASIOES.map((o) => [o, o] as const)} />
      <Opcoes titulo="Clima" valor={clima} mudar={setClima} opcoes={CLIMAS.map((c) => [c, NOME_CLIMA[c]] as const)} />
      {falta
        ? <div className="aviso linha">Falta {falta} no acervo para fechar um look.<button className="texto" onClick={adicionar}>Adicionar peças</button></div>
        : <button className="btn azul" onClick={montar} disabled={indo}>{indo ? "Montando seus looks..." : looks.length ? "Montar outros looks" : "Montar looks"}</button>}
      {erro && <p className="aviso erro" role="alert">{erro}</p>}
      <section ref={resultado} className="looks" aria-live="polite">
        {looks.map((l) => <CartaoLook key={l.id} look={l} pecas={pecas} fotos={fotos} recarregar={recarregar}
          aoVotar={(m) => setLooks((ls) => ls.map((x) => (x.id === l.id ? { ...x, ...m } : x)))} />)}
      </section>
    </div>
  );
}
