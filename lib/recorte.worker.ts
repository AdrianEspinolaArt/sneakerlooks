import { removeBackground } from "@imgly/background-removal";

// Roda fora da tela: cada recorte leva vários segundos e congelaria os toques.
self.onmessage = async ({ data: { id, foto } }: MessageEvent<{ id: number; foto: Blob }>) => {
  const caminho = process.env.NEXT_PUBLIC_RECORTE_URL;
  try {
    const png = await removeBackground(foto, {
      ...(caminho ? { publicPath: caminho } : {}),
      model: "isnet_fp16",
      output: { format: "image/png" },
      progress: (chave, atual, total) => {
        if (chave.startsWith("fetch") && total) self.postMessage({ id, pct: Math.round((atual / total) * 100) });
      },
    });
    self.postMessage({ id, png });
  } catch (e) {
    self.postMessage({ id, erro: String(e) });
  }
};
