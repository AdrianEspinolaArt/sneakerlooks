const LADO_MAX = 1024;

function tela(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
const paraBlob = (c: HTMLCanvasElement, tipo: string, q: number) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Não deu para gerar a imagem."))), tipo, q));

/** Reduz a foto do celular antes de qualquer processamento. */
export async function reduzir(arquivo: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); }
  catch { throw new Error("Este navegador não abre esse tipo de foto. Use JPG, PNG ou WebP."); }
  const k = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
  const c = tela(bmp.width * k, bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return paraBlob(c, "image/jpeg", 0.92);
}

let operario: Worker | null = null;
let ultimoId = 0;

/** Tira o fundo no próprio aparelho, em segundo plano. A foto não sai daqui nesta etapa. */
export async function recortar(foto: Blob, progresso?: (pct: number) => void): Promise<Blob> {
  const w = (operario ??= new Worker(new URL("./recorte.worker.ts", import.meta.url), { type: "module" }));
  const id = ++ultimoId;
  const png = await new Promise<Blob>((ok, no) => {
    const limparOuvintes = () => { w.removeEventListener("message", ouvir); w.removeEventListener("error", quebrou); };
    const ouvir = ({ data }: MessageEvent<{ id: number; pct?: number; png?: Blob; erro?: string }>) => {
      if (data.id !== id) return;
      if (data.pct !== undefined) return progresso?.(data.pct);
      limparOuvintes();
      if (data.png) ok(data.png); else no(new Error(data.erro));
    };
    const quebrou = (e: ErrorEvent) => {
      limparOuvintes();
      w.terminate(); operario = null; // a próxima foto começa com um novo
      no(new Error(e.message || "O recortador parou."));
    };
    w.addEventListener("message", ouvir);
    w.addEventListener("error", quebrou);
    w.postMessage({ id, foto });
  });
  return aparar(png);
}

/** Apaga manchas soltas do fundo: só ficam a peça e partes com pelo menos 8% do tamanho dela (o outro pé, por exemplo). */
function limpar(data: Uint8ClampedArray, w: number, h: number) {
  const n = w * h;
  const grupo = new Int32Array(n);
  const pilha = new Int32Array(n);
  const tamanhos = [0];
  const firme = (i: number) => data[i * 4 + 3] > 140;
  for (let s = 0; s < n; s++) {
    if (grupo[s] || !firme(s)) continue;
    const id = tamanhos.length;
    let topo = 0, area = 0;
    pilha[topo++] = s; grupo[s] = id;
    while (topo) {
      const i = pilha[--topo], x = i % w;
      area++;
      if (x > 0 && !grupo[i - 1] && firme(i - 1)) { grupo[i - 1] = id; pilha[topo++] = i - 1; }
      if (x < w - 1 && !grupo[i + 1] && firme(i + 1)) { grupo[i + 1] = id; pilha[topo++] = i + 1; }
      if (i >= w && !grupo[i - w] && firme(i - w)) { grupo[i - w] = id; pilha[topo++] = i - w; }
      if (i < n - w && !grupo[i + w] && firme(i + w)) { grupo[i + w] = id; pilha[topo++] = i + w; }
    }
    tamanhos.push(area);
  }
  const minimo = tamanhos.reduce((a, b) => Math.max(a, b), 0) * 0.08;
  // Mantém 2 px em volta da peça para a borda continuar suave.
  const manter = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!grupo[i] || tamanhos[grupo[i]] < minimo) continue;
    const x = i % w, y = (i - x) / w;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const a = x + dx, b = y + dy;
      if (a >= 0 && a < w && b >= 0 && b < h) manter[b * w + a] = 1;
    }
  }
  for (let i = 0; i < n; i++) if (!manter[i]) data[i * 4 + 3] = 0;
}

/** Corta a sobra transparente para as peças ficarem alinhadas entre si. */
async function aparar(png: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(png);
  const c = tela(bmp.width, bmp.height);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  bmp.close();
  const px = g.getImageData(0, 0, c.width, c.height);
  const { data } = px;
  limpar(data, c.width, c.height);
  g.putImageData(px, 0, 0);
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (data[(y * c.width + x) * 4 + 3] > 24) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if ((x1 - x0) * (y1 - y0) < c.width * c.height * 0.002) throw new Error("O recorte não achou a peça na foto.");
  const saida = tela(x1 - x0 + 1, y1 - y0 + 1);
  saida.getContext("2d")!.drawImage(c, -x0, -y0);
  return paraBlob(saida, "image/webp", 0.88);
}

/** Versão pequena, em fundo cinza, para a IA ler. O cinza evita que peça branca ou preta suma. */
export async function paraIA(foto: Blob): Promise<string> {
  const bmp = await createImageBitmap(foto);
  const k = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
  const c = tela(bmp.width * k, bmp.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#b9bec2"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.85).split(",")[1];
}
