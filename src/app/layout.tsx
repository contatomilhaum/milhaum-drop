import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RegisterServiceWorker } from "@/components/pwa/RegisterServiceWorker";

export const metadata: Metadata = {
  title: "milhaum — Gestão Multicanal e Dropshipping",
  description:
    "Hub centralizado para vendedores de marketplaces gerenciarem vendas, anúncios e catálogo de dropshipping.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "milhaum",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased">
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}
