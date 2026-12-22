"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ESTILOS, FORMALIDADE, NIVEIS_PADRAO, OCASIOES, OCASIOES_ESPORTE, PERFIL_PADRAO, type Perfil } from "@/lib/tipos";

export default function PerfilTela() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null);
  const [indo, setIndo] = useState(false);

  useEffect(() => {
    supabase.from("perfil").select("estilos, niveis, sobre, nao_misturar_marcas").maybeSingle().then(({ data, error }) => {
      if (error) return setAviso({ erro: true, texto: "Não deu para abrir seu perfil. Volte aqui em instantes." });
      setPerfil({ ...PERFIL_PADRAO, ...data, niveis: { ...NIVEIS_PADRAO, ...data?.niveis } });
    });
  }, []);

  const mudar = (m: Partial<Perfil>) => { setAviso(null); setPerfil((p) => ({ ...p!, ...m })); };

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setIndo(true);
    const { error } = await supabase.from("perfil").upsert({ ...perfil!, updated_at: new Date().toISOString() });
    setIndo(false);
    setAviso(error ? { erro: true, texto: "Não deu para salvar. Tente de novo." } : { erro: false, texto: "Perfil salvo. Os próximos looks já seguem isso." });
  }

  return (
    <div className="pilha" style={{ gap: "1.6rem" }}>
      <h1>Como você se veste</h1>
      {perfil && (
        <form className="pilha" style={{ gap: "1.8rem" }} onSubmit={salvar}>
          <fieldset><legend>Seu estilo</legend>
            <div className="linha">{ESTILOS.map((s) => (
              <label className="op" key={s}><input type="checkbox" checked={perfil.estilos.includes(s)}
                onChange={(e) => mudar({ estilos: e.target.checked ? [...perfil.estilos, s] : perfil.estilos.filter((x) => x !== s) })} /><span>{s}</span></label>
            ))}</div>
          </fieldset>
          <fieldset><legend>Quanto se arruma em cada ocasião</legend>
            <div className="ficha">{OCASIOES.filter((o) => !OCASIOES_ESPORTE.includes(o)).map((o) => (
              <label className="campo" key={o}>{o}
                <select value={perfil.niveis[o]} onChange={(e) => mudar({ niveis: { ...perfil.niveis, [o]: Number(e.target.value) } })}>
                  {FORMALIDADE.map((r, i) => <option key={r} value={i + 1}>{r}</option>)}
                </select></label>
            ))}</div>
          </fieldset>
          <label className="campo">O que a IA precisa saber
            <textarea rows={4} maxLength={500} value={perfil.sobre} onChange={(e) => mudar({ sobre: e.target.value })}
              placeholder="Ex: no trabalho prefiro cores neutras e calça reta. Não uso camisa de time fora do fim de semana." /></label>
          <fieldset><legend>Marcas</legend>
            <div className="linha"><label className="op"><input type="checkbox" checked={perfil.nao_misturar_marcas}
              onChange={(e) => mudar({ nao_misturar_marcas: e.target.checked })} /><span>Não misturar marcas esportivas</span></label></div>
            <p className="apagado" style={{ marginTop: ".6rem" }}>Com isso ligado, tênis Nike não vai com roupa Adidas, Puma e outras rivais. Nike e Jordan contam como a mesma marca.</p>
          </fieldset>
          {aviso && <p className={`aviso ${aviso.erro ? "erro" : ""}`} role="status">{aviso.texto}</p>}
          <button className="btn" disabled={indo}>{indo ? "Salvando..." : "Salvar perfil"}</button>
        </form>
      )}
      {!perfil && aviso && <p className="aviso erro" role="alert">{aviso.texto}</p>}
    </div>
  );
}
