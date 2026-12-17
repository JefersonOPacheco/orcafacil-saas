"use client";

import { useRef, useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import type { ActionResult } from "@/server/action";

type Act = (p: ActionResult<Record<string, unknown>> | null, fd: FormData) => Promise<ActionResult<Record<string, unknown>>>;

/** Envio de imagem com prévia. Campos extras vão como inputs escondidos. */
export function ImageUpload({
  action,
  currentUrl,
  fields = {},
  label = "Imagem",
  hint = "PNG, JPG ou WebP até 4 MB.",
  aspect = "aspect-video",
  removable = true,
  children,
}: {
  action: Act;
  currentUrl?: string | null;
  fields?: Record<string, string>;
  label?: string;
  hint?: string;
  aspect?: string;
  removable?: boolean;
  children?: React.ReactNode;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = preview ?? currentUrl;
  return (
    <div className="space-y-2">
      <div className="label">{label}</div>
      <div className={`relative overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 ${aspect}`}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center p-4 text-center text-xs text-slate-400">Nenhuma imagem</div>
        )}
      </div>
      <ActionForm action={action} success="Imagem salva." className="space-y-2">
        {Object.entries(fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {children}
        <input
          ref={input}
          type="file"
          name="file"
          accept="image/png,image/jpeg,image/webp"
          className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
        <p className="text-xs text-slate-500">{hint}</p>
        <div className="flex gap-2">
          <SubmitButton className="btn-primary btn-sm" pendingText="Enviando...">
            Salvar imagem
          </SubmitButton>
        </div>
      </ActionForm>
      {removable && currentUrl && (
        <ActionForm action={action} confirmText="Remover a imagem?">
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="remove" value="1" />
          <SubmitButton className="btn-ghost btn-sm text-red-600" pendingText="Removendo...">
            Remover imagem
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
