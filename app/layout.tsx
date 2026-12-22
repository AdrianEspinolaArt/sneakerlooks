import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "SneakerLooks",
  description: "Escolha o tênis e monte o look com as roupas que você já tem.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ced4d8" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
