"use client";
import { useRef, useState } from "react";
import { paraIA, recortar, reduzir } from "@/lib/imagem";
import { chamarApi, supabase } from "@/lib/supabase";
import { FICHA_VAZIA, type Ficha } from "@/lib/tipos";
import CamposFicha from "./CamposFicha";

type Rascunho = {
  id: string; etapa: "fila" | "recorte" | "leitura" | "pronta" | "salvando" | "falhou";
  original?: Blob; recorte?: Blob; usarOriginal: boolean; url?: string; pct?: number; semFicha?: boolean; ficha: Ficha; aviso?: string;
};

export default function Adicionar({ uid, recarregar }: { uid: string; recarregar: () => Promise<void> }) {
  const [itens, setItens] = useState<Rascunho[]>([]);
  const [salvas, setSalvas] = useState(0);
  const fila = useRef<Promise<void>>(Promise.resolve());
  const mudar = (id: string, m: Partial<Rascunho>) => setItens((l) => l.map((i) => (i.id === id ? { ...i, ...m } : i)));
  const tirar = (i: Rascunho) => { if (i.url) URL.revokeObjectURL(i.url); setItens((l) => l.filter((x) => x.id !== i.id)); };

  function receber(arquivos: FileList | null) {
    for (const arquivo of Array.from(arquivos ?? [])) {
      const id = crypto.randomUUID();
      setItens((l) => [...l, { id, etapa: "fila", usarOriginal: false, ficha: FICHA_VAZIA }]);
      // Uma por vez: o recorte usa bastante memória no celular.
      fila.current = fila.current.then(() => processar(id, arquivo));
    }
  }

  async function processar(id: string, arquivo: File) {
    let original: Blob;
    try { original = await reduzir(arquivo); }
    catch (e) { return mudar(id, { etapa: "falhou", aviso: (e as Error).message }); }
    mudar(id, { etapa: "recorte", original, url: URL.createObjectURL(original) });

    const avisos: string[] = [];
    let recorte: Blob | undefined;
    try { recorte = await recortar(original, (pct) => mudar(id, { pct })); }
    catch (e) { console.error(e); avisos.push("Não deu para tirar o fundo, então ficou a foto original. Um fundo liso e mais luz ajudam."); }
    mudar(id, { etapa: "leitura", recorte, usarOriginal: !recorte, ...(recorte ? { url: URL.createObjectURL(recorte) } : {}) });

    await ler(id, recorte ?? original, avisos.join(" "));
  }

  async function ler(id: string, foto: Blob, avisoAntes = "") {
    mudar(id, { etapa: "leitura", semFicha: false });
    try {
      const ficha = await chamarApi<Ficha>("/api/analisar", { imagem: await paraIA(foto) });
      mudar(id, { etapa: "pronta", ficha, aviso: avisoAntes });
    } catch (e) {
      mudar(id, { etapa: "pronta", semFicha: true, aviso: `${avisoAntes} ${(e as Error).message} Você também pode preencher a ficha à mão.`.trim() });
    }
  }

  function trocarFoto(i: Rascunho) {
    const usarOriginal = !i.usarOriginal;
    if (i.url) URL.revokeObjectURL(i.url);
    mudar(i.id, { usarOriginal, url: URL.createObjectURL((usarOriginal ? i.original : i.recorte)!) });
  }

  async function salvar(e: React.FormEvent, i: Rascunho) {
    e.preventDefault();
    const foto = (i.usarOriginal ? i.original : i.recorte)!;
    mudar(i.id, { etapa: "salvando", aviso: "" });
    const foto_path = `${uid}/${i.id}.${foto.type.split("/")[1]}`;
    const { error: e1 } = await supabase.storage.from("pecas").upload(foto_path, foto, { contentType: foto.type, cacheControl: "31536000" });
    const { error: e2 } = e1 ? { error: e1 } : await supabase.from("pecas").insert({ ...i.ficha, nome: i.ficha.nome.trim(), foto_path });
    if (e2) {
      if (!e1) await supabase.storage.from("pecas").remove([foto_path]);
      return mudar(i.id, { etapa: "pronta", aviso: "Não deu para salvar. Confira a internet e tente de novo." });
    }
    tirar(i); setSalvas((n) => n + 1);
    await recarregar();
  }

  const andando = itens.filter((i) => ["fila", "recorte", "leitura"].includes(i.etapa)).length;
  const andamento = (i: Rascunho) => i.etapa === "fila" ? "Na fila" : i.etapa === "leitura" ? "Lendo a peça..."
    : i.pct !== undefined && i.pct < 100 ? `Baixando o recortador: ${i.pct}%` : "Tirando o fundo...";

  return (
    <div className="pilha" style={{ gap: "1.6rem" }}>
      <h1>Fotografe a peça sozinha</h1>
      <p>Use luz do dia e um fundo liso que contraste com ela. Tênis fica melhor de lado, roupa fica melhor esticada. Na primeira vez o site baixa o recortador, cerca de 100 MB, então use o Wi-Fi.</p>
      <div className="origens">
        <label className="soltar">
          <input type="file" accept="image/*" multiple onChange={(e) => { receber(e.target.files); e.target.value = ""; }} />
          <h2>Escolher da galeria</h2><span>Marque várias de uma vez</span>
        </label>
        <label className="soltar">
          <input type="file" accept="image/*" capture="environment" onChange={(e) => { receber(e.target.files); e.target.value = ""; }} />
          <h2>Tirar foto</h2><span>Uma por vez, e já entra na fila</span>
        </label>
      </div>
      {andando > 0 && <p className="aviso" role="status">{andando === 1 ? "1 foto sendo preparada" : `${andando} fotos sendo preparadas, uma por vez`}. Pode ir adicionando mais e salvando as prontas. Deixe esta página aberta.</p>}
      {salvas > 0 && <p className="aviso" role="status">{salvas === 1 ? "1 peça salva" : `${salvas} peças salvas`} no acervo.</p>}
      {itens.map((i) => (
        <article className="rascunho" key={i.id}>
          <div className="foto">{i.url && <img src={i.url} alt={i.ficha.nome || "Peça nova"} />}</div>
          <div className="corpo">
            {i.etapa === "falhou" ? <div className="pilha"><p className="aviso erro" role="alert">{i.aviso}</p><div><button className="btn vazado" onClick={() => tirar(i)}>Descartar</button></div></div>
              : i.etapa === "pronta" || i.etapa === "salvando" ? (
                <form className="pilha" onSubmit={(e) => salvar(e, i)}>
                  <h2>Confira a ficha</h2>
                  {i.aviso && <p className="aviso erro" role="alert">{i.aviso}</p>}
                  {i.semFicha && <div><button type="button" className="btn vazado" onClick={() => ler(i.id, (i.recorte ?? i.original)!)}>Ler a peça de novo</button></div>}
                  <CamposFicha ficha={i.ficha} mudar={(ficha) => mudar(i.id, { ficha })} />
                  <div className="linha">
                    <button className="btn" disabled={i.etapa === "salvando" || !i.ficha.nome.trim()}>{i.etapa === "salvando" ? "Salvando..." : "Salvar no acervo"}</button>
                    {i.recorte && <button type="button" className="btn vazado" onClick={() => trocarFoto(i)}>{i.usarOriginal ? "Usar recorte" : "Usar foto original"}</button>}
                    <button type="button" className="texto" onClick={() => tirar(i)}>Descartar</button>
                  </div>
                </form>
              ) : <p role="status">{andamento(i)}</p>}
          </div>
        </article>
      ))}
    </div>
  );
}
