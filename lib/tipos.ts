export const CATEGORIAS = {
  tenis: "Tênis", camiseta: "Camiseta", camisa: "Camisa", moletom: "Moletom", jaqueta: "Jaqueta",
  calca: "Calça", shorts: "Shorts", bone: "Boné",
  oculos: "Óculos", relogio: "Relógio", anel: "Anel", pulseira: "Pulseira", acessorio: "Acessório",
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const PARTE_DE_CIMA: Categoria[] = ["camiseta", "camisa", "moletom", "jaqueta"];
export const PARTE_DE_BAIXO: Categoria[] = ["calca", "shorts"];
export const MIUDOS: Categoria[] = ["oculos", "relogio", "anel", "pulseira", "acessorio"];
/** Máximo de peças do mesmo tipo em um look. */
export const MAXIMO: Partial<Record<Categoria, number>> = { bone: 1, oculos: 1, relogio: 1, anel: 2, pulseira: 2, acessorio: 2 };
export const CLIMAS = ["calor", "ameno", "frio"] as const;
export const OCASIOES = ["Rolê", "Trabalho", "Encontro", "Dia a dia", "Festa", "Academia", "Corrida"] as const;
/** Aqui função vem antes de estilo, e o nível de arrumação é sempre 1. */
export const OCASIOES_ESPORTE: readonly string[] = ["Academia", "Corrida"];
export const FORMALIDADE = ["Bem largado", "Casual", "Casual arrumado", "Social leve", "Social"];

export type Ficha = {
  nome: string; marca: string; categoria: Categoria; cor_principal: string; cor_secundaria: string;
  estampa: string; tecido: string; caimento: string; formalidade: number; clima: string[];
};
export type Peca = Ficha & { id: string; foto_path: string; ultimo_uso: string | null; created_at: string };
export const MOTIVOS = { cores: "As cores", marcas: "As marcas", caimento: "O caimento", ocasiao: "Não é pra ocasião", estilo: "Não é meu estilo" } as const;
export type Motivo = keyof typeof MOTIVOS;
export type Ocasiao = (typeof OCASIOES)[number];
export type Perfil = { estilos: string[]; niveis: Partial<Record<Ocasiao, number>>; sobre: string; nao_misturar_marcas: boolean };
export const ESTILOS = ["Casual", "Streetwear", "Minimalista", "Esportivo", "Social", "Skate", "Vintage", "Alternativo"] as const;
/** Nível de arrumação por ocasião, na mesma escala de 1 a 5 da ficha das peças. */
export const NIVEIS_PADRAO: Record<Ocasiao, number> = { "Rolê": 2, Trabalho: 3, Encontro: 3, "Dia a dia": 2, Festa: 3, Academia: 1, Corrida: 1 };
export const PERFIL_PADRAO: Perfil = { estilos: [], niveis: NIVEIS_PADRAO, sobre: "", nao_misturar_marcas: true };
export type Feedback = "curti" | "nada_a_ver" | "usei";
export type Look = {
  id: string; tenis_id: string; titulo: string; motivo: string; ocasiao: string;
  feedback: Feedback | null; motivo_feedback?: Motivo | null; pecas: string[];
};
export const FICHA_VAZIA: Ficha = {
  nome: "", marca: "", categoria: "camiseta", cor_principal: "", cor_secundaria: "", estampa: "",
  tecido: "", caimento: "", formalidade: 2, clima: ["ameno"],
};

const DIA = 86_400_000;
/** Dias desde o último uso, ou desde o cadastro se a peça nunca foi usada. */
export function diasParada(p: Pick<Peca, "ultimo_uso" | "created_at">) {
  // Data sem hora seria lida como UTC e viraria "ontem" no Brasil.
  const desde = new Date(p.ultimo_uso ? `${p.ultimo_uso}T00:00` : p.created_at).getTime();
  return Math.max(0, Math.floor((Date.now() - desde) / DIA));
}
