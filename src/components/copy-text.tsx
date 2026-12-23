"use client";

import { useState } from "react";

/** Campo com um texto (ex.: link) e botão "Copiar". */
export function CopyText({ value, label = "Copiar link" }: { value: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={value} aria-label="Seu link de indicação" className="input min-w-0 flex-1 bg-slate-50 text-sm" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className="btn-primary shrink-0"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setOk(true);
            setTimeout(() => setOk(false), 2000);
          } catch {
            /* sem permissão: o campo continua selecionável */
          }
        }}
      >
        {ok ? "Copiado ✓" : label}
      </button>
    </div>
  );
}
