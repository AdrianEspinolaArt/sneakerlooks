"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Look, Peca } from "@/lib/tipos";
import CartaoLook from "./CartaoLook";

type Props = { pecas: Peca[]; fotos: Record<string, string>; recarregar: () => void };

export default function Salvos({ pecas, fotos, recarregar }: Props) {
  const [looks, setLooks] = useState<Look[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    supabase.from("looks").select("id, tenis_id, titulo, motivo, ocasiao, feedback, motivo_feedback, look_pecas(peca_id)")
      .in("feedback", ["curti", "usei"]).order("created_at", { ascending: false }).limit(60)
      .then(({ data, error }) => {
        if (error) return setErro(true);
        setLooks(data.map(({ look_pecas, ...l }) => ({ ...l, pecas: look_pecas.map((x) => x.peca_id) })) as Look[]);
      });
  }, []);

  return (
    <div className="pilha" style={{ gap: "1.6rem" }}>
      <h1>Looks que deram certo</h1>
      {erro && <p className="aviso erro" role="alert">Não deu para abrir seus looks. Volte aqui em instantes.</p>}
      {looks?.length === 0 && <p>Marque Curti ou Usei hoje em um look e ele fica guardado aqui.</p>}
      <div className="looks">
        {looks?.map((l) => <CartaoLook key={l.id} look={l} pecas={pecas} fotos={fotos} recarregar={recarregar}
          aoVotar={(m) => setLooks((ls) => ls!.map((x) => (x.id === l.id ? { ...x, ...m } : x)))} />)}
      </div>
    </div>
  );
}
