"use client";
import { useId } from "react";

type Props<T extends string> = { titulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; mudar: (v: T) => void; rolar?: boolean };

export default function Opcoes<T extends string>({ titulo, opcoes, valor, mudar, rolar }: Props<T>) {
  const nome = useId();
  return (
    <fieldset>
      <legend className={rolar ? "sr" : undefined}>{titulo}</legend>
      <div className={rolar ? "rolagem" : "linha"}>
        {opcoes.map(([v, rotulo]) => (
          <label className="op" key={v}>
            <input type="radio" name={nome} checked={v === valor} onChange={() => mudar(v)} /><span>{rotulo}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
