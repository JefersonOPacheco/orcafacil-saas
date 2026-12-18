"use client";

import { useState } from "react";

/** Copiar / mandar pelo WhatsApp a lista de materiais para a loja passar o preço. */
export function QuoteRequestButtons({ text, href, supplierName }: { text: string; href: string; supplierName?: string }) {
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
    <div className="space-y-2">
      <button type="button" onClick={copy} className="btn-secondary w-full">
        {copied ? "✓ Lista copiada" : "Copiar lista para pedir cotação"}
      </button>
      <a href={href} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25D366] font-semibold text-white hover:brightness-95">
        {supplierName ? `Pedir cotação à ${supplierName} no WhatsApp` : "Pedir cotação no WhatsApp"}
      </a>
    </div>
  );
}
