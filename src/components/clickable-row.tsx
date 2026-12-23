"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Linha de tabela que abre o item ao clicar em qualquer parte dela (links e botões dentro continuam funcionando). */
export function ClickableRow({ href, className = "", children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <tr
      className={`cursor-pointer ${className}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button,input,select,textarea,label")) return;
        if (window.getSelection()?.toString()) return;
        if (e.ctrlKey || e.metaKey) window.open(href, "_blank");
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
