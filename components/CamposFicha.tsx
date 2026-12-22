"use client";
import { CATEGORIAS, CLIMAS, FORMALIDADE, type Categoria, type Ficha } from "@/lib/tipos";

const TEXTOS: [keyof Ficha, string][] = [
  ["marca", "Marca"], ["cor_principal", "Cor principal"], ["cor_secundaria", "Outra cor"], ["estampa", "Estampa"], ["caimento", "Caimento"], ["tecido", "Tecido"],
];

export default function CamposFicha({ ficha, mudar }: { ficha: Ficha; mudar: (f: Ficha) => void }) {
  return (
    <div className="ficha">
      <label className="campo toda">Nome<input value={ficha.nome} maxLength={80} required onChange={(e) => mudar({ ...ficha, nome: e.target.value })} /></label>
      <label className="campo">Tipo
        <select value={ficha.categoria} onChange={(e) => mudar({ ...ficha, categoria: e.target.value as Categoria })}>
          {Object.entries(CATEGORIAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </label>
      {TEXTOS.map(([k, r]) => (
        <label className="campo" key={k}>{r}<input value={String(ficha[k])} maxLength={60} onChange={(e) => mudar({ ...ficha, [k]: e.target.value })} /></label>
      ))}
      <label className="campo toda">Estilo
        <select value={ficha.formalidade} onChange={(e) => mudar({ ...ficha, formalidade: Number(e.target.value) })}>
          {FORMALIDADE.map((r, i) => <option key={r} value={i + 1}>{r}</option>)}
        </select>
      </label>
      <fieldset className="toda"><legend>Combina com</legend>
        <div className="linha">{CLIMAS.map((c) => (
          <label className="op" key={c}><input type="checkbox" checked={ficha.clima.includes(c)}
            onChange={(e) => mudar({ ...ficha, clima: e.target.checked ? [...ficha.clima, c] : ficha.clima.filter((x) => x !== c) })} />
            <span>{c[0].toUpperCase() + c.slice(1)}</span></label>
        ))}</div>
      </fieldset>
    </div>
  );
}
