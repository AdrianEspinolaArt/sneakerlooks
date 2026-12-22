"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Peca } from "@/lib/tipos";
import Entrada from "@/components/Entrada";
import Montar from "@/components/Montar";
import Acervo from "@/components/Acervo";
import Adicionar from "@/components/Adicionar";
import PerfilTela from "@/components/Perfil";
import Salvos from "@/components/Salvos";

const ABAS = { montar: "Montar", salvos: "Looks", acervo: "Acervo", adicionar: "Adicionar", perfil: "Perfil" } as const;
type Aba = keyof typeof ABAS;

export default function Pagina() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [aba, setAba] = useState<Aba>("montar");
  const [pecas, setPecas] = useState<Peca[] | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const uid = sessao?.user.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const carregar = useCallback(async () => {
    setErro("");
    const { data, error } = await supabase.from("pecas").select("*").order("created_at", { ascending: false });
    if (error) return setErro("Não deu para abrir seu acervo. Confira a internet.");
    const lista = data as Peca[];
    if (lista.length) {
      const { data: urls } = await supabase.storage.from("pecas").createSignedUrls(lista.map((p) => p.foto_path), 86_400);
      const porCaminho = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
      setFotos(Object.fromEntries(lista.map((p) => [p.id, porCaminho.get(p.foto_path) ?? ""])));
    }
    setPecas(lista);
  }, []);

  useEffect(() => { setPecas(null); setFotos({}); if (uid) carregar(); }, [uid, carregar]);

  if (sessao === undefined) return null;
  if (!sessao) return <Entrada />;

  const props = { pecas: pecas ?? [], fotos, recarregar: carregar };
  const irPara = (a: Aba) => { setAba(a); window.scrollTo(0, 0); };
  return (
    <div className="app">
      <header className="topo">
        <span className="marca">SneakerLooks</span>
        <button className="texto" onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <main>
        {erro && <div className="aviso erro linha" role="alert">{erro}<button className="texto" onClick={carregar}>Tentar de novo</button></div>}
        {!pecas && !erro && <p role="status">Abrindo seu acervo...</p>}
        {pecas && <>
          {aba === "montar" && <Montar {...props} adicionar={() => irPara("adicionar")} />}
          {aba === "salvos" && <Salvos {...props} />}
          {aba === "acervo" && <Acervo {...props} adicionar={() => irPara("adicionar")} />}
          {aba === "perfil" && <PerfilTela />}
          {/* Fica montado para não perder fotos em andamento ao trocar de aba. */}
          <div hidden={aba !== "adicionar"}><Adicionar uid={sessao.user.id} recarregar={carregar} /></div>
        </>}
      </main>
      <nav className="abas" aria-label="Principal">
        {(Object.keys(ABAS) as Aba[]).map((a) => (
          <button key={a} aria-current={aba === a ? "page" : undefined} onClick={() => irPara(a)}>{ABAS[a]}</button>
        ))}
      </nav>
    </div>
  );
}
