export const CATEGORIAS = {
  tenis: "Tênis", camiseta: "Camiseta", camisa: "Camisa", moletom: "Moletom", jaqueta: "Jaqueta",
  calca: "Calça", shorts: "Shorts", bone: "Boné", acessorio: "Acessório",
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const PARTE_DE_CIMA: Categoria[] = ["camiseta", "camisa", "moletom", "jaqueta"];
export const PARTE_DE_BAIXO: Categoria[] = ["calca", "shorts"];
export const CLIMAS = ["calor", "ameno", "frio"] as const;
export const OCASIOES = ["Rolê", "Trabalho", "Encontro", "Dia a dia", "Festa"] as const;
export const FORMALIDADE = ["Bem largado", "Casual", "Casual arrumado", "Social leve", "Social"];

export type Ficha = {
  nome: string; categoria: Categoria; cor_principal: string; cor_secundaria: string;
  estampa: string; tecido: string; caimento: string; formalidade: number; clima: string[];
};
export type Peca = Ficha & { id: string; foto_path: string; ultimo_uso: string | null; created_at: string };
export type Feedback = "curti" | "nada_a_ver" | "usei";
export type Look = {
  id: string; tenis_id: string; titulo: string; motivo: string; ocasiao: string;
  feedback: Feedback | null; pecas: string[];
};
export const FICHA_VAZIA: Ficha = {
  nome: "", categoria: "camiseta", cor_principal: "", cor_secundaria: "", estampa: "",
  tecido: "", caimento: "", formalidade: 2, clima: ["ameno"],
};

const DIA = 86_400_000;
/** Dias desde o último uso, ou desde o cadastro se a peça nunca foi usada. */
export function diasParada(p: Pick<Peca, "ultimo_uso" | "created_at">) {
  // Data sem hora seria lida como UTC e viraria "ontem" no Brasil.
  const desde = new Date(p.ultimo_uso ? `${p.ultimo_uso}T00:00` : p.created_at).getTime();
  return Math.max(0, Math.floor((Date.now() - desde) / DIA));
}
