import type { Metadata, Viewport } from "next";
import { NavProgress } from "@/components/nav-progress";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "OrçaFácil", template: "%s · OrçaFácil" },
  description: "Orçamentos, propostas com assinatura online e gestão de obras para empresas de serviços.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <NavProgress />
        {children}
      </body>
    </html>
  );
}
