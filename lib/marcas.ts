// Marcas esportivas que não se misturam no mesmo look. Jordan é da Nike, então andam juntas.
// Marca fora desta lista (Zara, Hering, High...) combina com qualquer uma.
const GRUPOS: Record<string, string[]> = {
  Nike: ["nike", "jordan", "air force", "air max"],
  Adidas: ["adidas", "yeezy"],
  Puma: ["puma"], "New Balance": ["new balance"], Asics: ["asics", "onitsuka"], Mizuno: ["mizuno"], Fila: ["fila"],
  "Under Armour": ["under armour"], Reebok: ["reebok"], Olympikus: ["olympikus"], Umbro: ["umbro"], Kappa: ["kappa"],
};

/** Grupo esportivo da peça, ou null se a marca for neutra. Sem marca preenchida, olha o nome. */
export function grupoEsportivo(p: { marca: string; nome: string }): string | null {
  const texto = ` ${(p.marca || p.nome).toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  for (const [grupo, termos] of Object.entries(GRUPOS)) if (termos.some((t) => texto.includes(` ${t} `))) return grupo;
  return null;
}
