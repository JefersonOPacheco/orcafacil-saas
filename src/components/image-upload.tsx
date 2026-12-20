"use client";

import { useRef, useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import { FilePicker } from "./file-picker";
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
      <button
        type="button"
        onClick={() => input.current?.click()}
        className={`relative block w-full overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-slate-400 ${aspect}`}
        aria-label={`Escolher ${label.toLowerCase()}`}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center p-4 text-center text-xs text-slate-400">Clique para escolher uma imagem</div>
        )}
      </button>
      <ActionForm action={action} success="Imagem salva." className="space-y-2">
        {Object.entries(fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {children}
        <FilePicker
          ref={input}
          name="file"
          accept="image/png,image/jpeg,image/webp"
          buttonText={shown ? "Trocar imagem" : "Escolher imagem"}
          emptyText="Nenhuma imagem escolhida"
          onFiles={(fs) => {
            const f = fs?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
        <p className="text-xs text-slate-500">{hint}</p>
        {preview && (
          <div className="flex gap-2">
            <SubmitButton className="btn-primary btn-sm" pendingText="Enviando...">
              Salvar imagem
            </SubmitButton>
          </div>
        )}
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
