"use client";

import { useState } from "react";
import { formatCep, formatDocument, formatPhone, maskCep, maskDocument, maskPhone } from "@/lib/br";

export type MaskKind = "phone" | "document" | "cep";

const MASKS: Record<MaskKind, { mask: (v: string) => string; format: (v: string) => string; inputMode: "tel" | "numeric"; placeholder: string}> = {
  phone: { mask: maskPhone, format: formatPhone, inputMode: "tel", placeholder: "(11) 98765-4321" },
  document: { mask: maskDocument, format: formatDocument, inputMode: "numeric", placeholder: "000.000.000-00" },
  cep: { mask: maskCep, format: formatCep, inputMode: "numeric", placeholder: "00000-000" },
};

/** Aplica a máscara ao digitar. Valor com letras (ex.: dado antigo) não é mexido até a pessoa editar. */
export function applyMask(kind: MaskKind, v: string) {
  if (/[a-z]/i.test(v)) return v;
  return MASKS[kind].mask(v);
}

type Props = { mask: MaskKind } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "defaultValue"> &
  ({ value: string; onValue: (v: string) => void; defaultValue?: never } | { value?: never; onValue?: never; defaultValue?: string | null });

/**
 * Campo com máscara de telefone, CPF/CNPJ ou CEP.
 * Controlado (value + onValue) ou solto dentro de um formulário (defaultValue + name).
 */
export function MaskedInput({ mask, value, onValue, defaultValue, className = "input", ...rest }: Props) {
  const m = MASKS[mask];
  const [inner, setInner] = useState(() => m.format(defaultValue ?? ""));
  const controlled = onValue !== undefined;
  const current = controlled ? (value ?? "") : inner;
  return (
    <input
      inputMode={m.inputMode}
      placeholder={m.placeholder}
      {...rest}
      className={className}
      value={current}
      onChange={(e) => {
        const v = applyMask(mask, e.target.value);
        if (controlled) onValue!(v);
        else setInner(v);
      }}
    />
  );
}
