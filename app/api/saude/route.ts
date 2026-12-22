import { unstable_cache } from "next/cache";
import { ErroApi, gemini } from "@/lib/servidor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Desenho de uma camiseta preta, 96 px.
const CAMISETA = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABgAGADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCxRSUVzG4tFJSMwVSzEBRySTgCgB1FNVgyhlIIPQjvS0ALRSUjMqKWdgqjqScAUAOopoIYAggg9CO9LQAtFJRQAlFJVPVlnbTpvszskijPy9SO4oQDNQ1e2sQVJ8yX+4p6fU9q5i/1O5v2/eviPtGvAH+NU+vNJW8YJGTk2WrS/urP/j3mZV/unkflWlH4muQMSQROfUEisOim4piTaNyTxNcsMRwRIfU5NZl1fXV4f9ImZx2XoB+FVqKFFIG2y9p+q3NgQI23xd426fh6V1Gn6rbXwCo2yXvG3X8PWuJpQSCCCQR0IpSgmNSaPQ6Kq6csyWEIuXZ5duWJ6/SrNYGolFJRQBxWq2v2O/kjA+Qncn0NVMHGccetdtd2FteSRvcIWMecDOM/WsjxMiRxWqRoqKC2AowO1bRnfQzcbanP0UUVoQFFFFAC4OM449avaLafa9RRWGY0+d/w7fnWn4bjjms7lJUV1LjIYZ7Vq2djb2RkNupXzDk5Oce1Zyna6LUepbopKKxNBKKTNGaAFrA8U/dtvq39K3s1g+KPu231b+lXDcmWxz1FFFbmQUUUUAdJ4X/49rj/AHx/KtysLwv/AMe0/wDvj+Vbma557m0dhaKTNGakY2ikooAdWD4o+7bfVv6VuVheJ/u231b+lXD4iZbGBRRRW5kFFFFAHR+GP+Pef/fH8q26w/DP/HvP/vj+VbVc89zWOwtFJRUlCUUmaM0wFqteWMF6EE4Y7M4wcVYzRmjYDO/sOx/uyf8AfdH9h2H92T/vutHNGafMxWRnf2HY/wB2T/vuj+w7H+7J/wB91o5ozRzMLIgs7OGyRlgDAMcnJzVikzRmkMWikzRmgD//2Q==";

const COMPARAR = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];

async function medir(tarefa: "leitura" | "looks", so?: string) {
  const inicio = Date.now();
  try {
    const { dados, modelo, ms } = tarefa === "leitura"
      ? await gemini<{ peca: string; cor: string }>("leitura",
          [{ inlineData: { mimeType: "image/jpeg", data: CAMISETA } }, { text: "Que peça de roupa é esta e de que cor? Responda em português." }],
          { type: "object", properties: { peca: { type: "string" }, cor: { type: "string" } }, required: ["peca", "cor"] })
      : await gemini<{ look: string }>("looks",
          [{ text: "Tênis branco, camiseta preta, calça cargo verde. Diga em uma frase por que combinam." }],
          { type: "object", properties: { look: { type: "string" } }, required: ["look"] }, so ? [{ modelo: so, raciocinio: "low" }] : undefined);
    return { ok: true, modelo, segundos: ms / 1000, resposta: dados };
  } catch (e) {
    return { ok: false, segundos: (Date.now() - inicio) / 1000, erro: e instanceof ErroApi ? e.message : "Falha inesperada" };
  }
}

// O resultado vale 5 minutos para todo mundo: a página é pública e não pode gastar a chave à toa.
const checar = unstable_cache(async () => {
  const [leitura, looks, ...cada] = await Promise.all([medir("leitura"), medir("looks"), ...COMPARAR.map((m) => medir("looks", m))]);
  const modelos = Object.fromEntries(COMPARAR.map((m, i) => [m, { ok: cada[i].ok, segundos: cada[i].segundos }]));
  return { testado_em: new Date().toISOString(), leitura, looks, modelos };
}, ["saude-ia-2"], { revalidate: 300 });

export async function GET() {
  return Response.json(await checar());
}
