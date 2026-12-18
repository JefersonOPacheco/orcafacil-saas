"use client";

import { useState } from "react";

/** Botões da lista de compra: copiar e mandar pelo WhatsApp (para a loja ou para quem vai comprar). */
export function ShoppingListActions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }
  return (
    <div className="mt-4 flex flex-wrap gap-2 print:hidden">
      <button type="button" onClick={copy} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        {copied ? "✓ Lista copiada" : "Copiar lista"}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:brightness-95"
      >
        Enviar lista pelo WhatsApp
      </a>
    </div>
  );
}
