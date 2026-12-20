"use client";

import { forwardRef, useId, useState } from "react";

/**
 * Campo de arquivo em português ("Escolher arquivo" / nome do arquivo escolhido).
 * O campo nativo do navegador aparece em inglês ("Choose File") em muitos aparelhos.
 */
export const FilePicker = forwardRef<
  HTMLInputElement,
  {
    name: string;
    accept?: string;
    required?: boolean;
    multiple?: boolean;
    buttonText?: string;
    emptyText?: string;
    onFiles?: (files: FileList | null) => void;
    "aria-label"?: string;
  }
>(function FilePicker({ name, accept, required, multiple, buttonText = "Escolher arquivo", emptyText = "Nenhum arquivo escolhido", onFiles, ...rest }, ref) {
  const id = useId();
  const [chosen, setChosen] = useState<string>("");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <label htmlFor={id} className="btn-secondary btn-sm shrink-0 cursor-pointer">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
        </svg>
        {buttonText}
      </label>
      <input
        ref={ref}
        id={id}
        type="file"
        name={name}
        accept={accept}
        required={required}
        multiple={multiple}
        aria-label={rest["aria-label"] ?? buttonText}
        // Escondido de um jeito que o navegador ainda valida o "required".
        className="sr-only"
        onChange={(e) => {
          const fs = e.target.files;
          setChosen(!fs?.length ? "" : fs.length === 1 ? fs[0].name : `${fs.length} arquivos`);
          onFiles?.(fs);
        }}
      />
      <span className={`min-w-0 truncate text-xs ${chosen ? "text-slate-700" : "text-slate-400"}`}>{chosen || emptyText}</span>
    </div>
  );
});
