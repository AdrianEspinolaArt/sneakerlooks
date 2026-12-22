"use client";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CATEGORIAS, diasParada, type Categoria, type Ficha, type Peca } from "@/lib/tipos";
import CamposFicha from "./CamposFicha";
import { tempoParada } from "./Montar";
import Opcoes from "./Opcoes";

type Props = { pecas: Peca[]; fotos: Record<string, string>; recarregar: () => Promise<void>; adicionar: () => void };

export default function Acervo({ pecas, fotos, recarregar, adicionar }: Props) {
  const [filtro, setFiltro] = useState<Categoria | "todas" | "paradas">("todas");
  const [aberta, setAberta] = useState<Peca | null>(null);

  if (!pecas.length) return (
    <div className="pilha"><h1>Seu acervo está vazio</h1><p>Comece pelas peças que você mais usa.</p>
      <div><button className="btn" onClick={adicionar}>Adicionar peças</button></div></div>
  );
  const tipos = (Object.keys(CATEGORIAS) as Categoria[]).filter((c) => pecas.some((p) => p.categoria === c));
  const lista = filtro === "todas" ? pecas
    : filtro === "paradas" ? [...pecas].sort((a, b) => diasParada(b) - diasParada(a))
    : pecas.filter((p) => p.categoria === filtro);

  return (
    <div className="pilha">
      <h1>{pecas.length} {pecas.length === 1 ? "peça" : "peças"} no acervo</h1>
      <Opcoes rolar titulo="Filtrar" valor={filtro} mudar={setFiltro}
        opcoes={[["todas", "Todas"], ["paradas", "Mais paradas"], ...tipos.map((c) => [c, CATEGORIAS[c]] as const)]} />
      <div className="grade">
        {lista.map((p) => (
          <button className="peca" key={p.id} onClick={() => setAberta(p)}>
            <span className="foto">{fotos[p.id] && <img src={fotos[p.id]} alt="" loading="lazy" />}</span>
            <span className="leg"><strong>{p.nome}</strong><small className="apagado">{tempoParada(p)}</small></span>
          </button>
        ))}
      </div>
      {aberta && <Editar key={aberta.id} peca={aberta} fechar={() => setAberta(null)} recarregar={recarregar} />}
    </div>
  );
}

function Editar({ peca, fechar, recarregar }: { peca: Peca; fechar: () => void; recarregar: () => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ficha, setFicha] = useState<Ficha>(() => {
    const { nome, marca, categoria, cor_principal, cor_secundaria, estampa, tecido, caimento, formalidade, clima } = peca;
    return { nome, marca, categoria, cor_principal, cor_secundaria, estampa, tecido, caimento, formalidade, clima };
  });
  const [confirmar, setConfirmar] = useState(false);
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setIndo(true);
    const { error } = await supabase.from("pecas").update({ ...ficha, nome: ficha.nome.trim() }).eq("id", peca.id);
    if (error) { setIndo(false); return setErro("Não deu para salvar. Tente de novo."); }
    await recarregar(); fechar();
  }
  async function apagar() {
    setIndo(true);
    const { error } = await supabase.from("pecas").delete().eq("id", peca.id);
    if (error) { setIndo(false); return setErro("Não deu para apagar. Tente de novo."); }
    await supabase.storage.from("pecas").remove([peca.foto_path]);
    await recarregar(); fechar();
  }
  return (
    <dialog ref={ref} onClose={fechar} aria-labelledby="titulo-editar">
      <form className="pilha" onSubmit={salvar}>
        <h2 id="titulo-editar">Editar peça</h2>
        <CamposFicha ficha={ficha} mudar={setFicha} />
        {erro && <p className="aviso erro" role="alert">{erro}</p>}
        {confirmar
          ? <div className="aviso erro pilha"><p>Apagar esta peça? {peca.categoria === "tenis" ? "Os looks salvos com este tênis somem junto." : "Ela sai dos looks salvos."} Não dá para desfazer.</p>
              <div className="linha"><button type="button" className="btn" disabled={indo} onClick={apagar}>Apagar peça</button><button type="button" className="btn vazado" onClick={() => setConfirmar(false)}>Manter</button></div></div>
          : <div className="linha"><button className="btn" disabled={indo || !ficha.nome.trim()}>Salvar</button><button type="button" className="btn vazado" onClick={fechar}>Fechar</button>
              <button type="button" className="texto" onClick={() => setConfirmar(true)}>Apagar peça</button></div>}
      </form>
    </dialog>
  );
}
