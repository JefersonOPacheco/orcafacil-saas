"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deletePhotoAction, regenerateTrackAction, uploadPhotoAction } from "@/actions/tracking";
import { PhotoGallery } from "./photo-gallery";

type Stage = { id: string; name: string; done: boolean };
type Photo = { id: string; stageId: string | null; caption: string };

/** Reduz a foto no próprio celular antes de enviar (fotos de câmera têm 3–10 MB). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {
    /* navegador sem suporte: manda o arquivo original */
  }
  return file;
}

export function ProjectPhotos({ projectId, stages, photos, canEdit, max }: { projectId: string; stages: Stage[]; photos: Photo[]; canEdit: boolean; max: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const firstOpen = stages.find((s) => !s.done)?.id ?? "";
  const [stageId, setStageId] = useState(firstOpen);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const left = max - photos.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, Math.max(0, left));
    const errs: string[] = [];
    if (files.length > list.length) errs.push(`Limite de ${max} fotos por obra: ${files.length - list.length} não foram enviadas.`);
    for (const [i, f] of list.entries()) {
      setProgress(`Enviando ${i + 1} de ${list.length}…`);
      const blob = await shrink(f);
      if (blob.size > 4 * 1024 * 1024) {
        errs.push(`${f.name}: foto grande demais para enviar.`);
        continue;
      }
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("stageId", stageId);
      fd.set("caption", caption);
      fd.set("file", blob, f.name.replace(/\.\w+$/, "") + ".jpg");
      try {
        const r = await uploadPhotoAction(fd);
        if (!r.ok) errs.push(`${f.name}: ${r.error}`);
      } catch {
        errs.push(`${f.name}: falha na conexão. Tente de novo.`);
      }
    }
    setErrors(errs);
    setProgress(null);
    setCaption("");
    if (input.current) input.current.value = "";
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Apagar esta foto? O cliente também deixa de ver.")) return;
    const r = await deletePhotoAction(projectId, id);
    if (!r.ok) setErrors([r.error]);
    router.refresh();
  }

  const stageName = (id: string | null) => stages.find((s) => s.id === id)?.name ?? "Outras fotos";
  const groups = [...stages.map((s) => s.id), null]
    .map((id) => ({ id, name: stageName(id), photos: photos.filter((p) => (p.stageId ?? null) === id) }))
    .filter((g) => g.photos.length);

  return (
    <div className="space-y-5">
      {canEdit && (
        <div className="rounded-lg bg-slate-50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Etapa</span>
              <select className="input" value={stageId} onChange={(e) => setStageId(e.target.value)}>
                <option value="">Sem etapa (geral)</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.done ? " ✓" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Legenda (opcional)</span>
              <input className="input" value={caption} maxLength={200} onChange={(e) => setCaption(e.target.value)} placeholder="Ex.: estrutura da parede pronta" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input ref={input} type="file" accept="image/*" multiple className="sr-only" id="obra-fotos" onChange={(e) => upload(e.target.files)} disabled={!!progress || left <= 0} />
            <label htmlFor="obra-fotos" className={`btn-primary cursor-pointer ${progress || left <= 0 ? "pointer-events-none opacity-60" : ""}`}>
              {progress ?? "📷 Adicionar fotos"}
            </label>
            <span className="text-xs text-slate-500">
              No celular dá para tirar a foto na hora. {photos.length}/{max} fotos.
            </span>
          </div>
          {errors.length > 0 && (
            <ul role="alert" className="mt-3 space-y-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {groups.length ? (
        groups.map((g) => (
          <div key={g.id ?? "geral"}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {g.name} · {g.photos.length}
            </div>
            <PhotoGallery
              photos={g.photos.map((p) => ({ id: p.id, thumb: `/api/obra-foto/${p.id}?t=thumb`, full: `/api/obra-foto/${p.id}`, caption: p.caption, label: g.name }))}
              onDelete={canEdit ? remove : undefined}
            />
          </div>
        ))
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Nenhuma foto ainda. As fotos aparecem para o cliente no link de acompanhamento.</p>
      )}
    </div>
  );
}

export function TrackLink({
  projectId,
  url,
  state,
  days,
  clientPhone,
  clientName,
  companyName,
  canRegenerate,
}: {
  projectId: string;
  url: string;
  state: { open: boolean; reason?: string; closesAt: string | null };
  days: number;
  clientPhone: string;
  clientName: string;
  companyName: string;
  canRegenerate: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const fmt = (d: string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const digits = clientPhone.replace(/\D/g, "");
  const msg = `Olá, ${clientName.split(" ")[0]}! Aqui você acompanha a sua obra com a ${companyName}: as etapas e as fotos, atualizadas pela equipe.\n${url}`;
  const wa = digits.length >= 10 ? `https://wa.me/${digits.length <= 11 ? "55" + digits : digits}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copie o link:", url);
    }
  }
  async function regenerate() {
    if (!window.confirm("Trocar o link? O link antigo para de funcionar na hora e você precisa mandar o novo ao cliente.")) return;
    setBusy(true);
    await regenerateTrackAction(projectId);
    setBusy(false);
    router.refresh();
  }

  const status = !state.open
    ? state.reason === "cancelled"
      ? { tone: "bg-slate-100 text-slate-600", text: "Indisponível: obra cancelada" }
      : { tone: "bg-slate-100 text-slate-600", text: `Encerrado em ${state.closesAt ? fmt(state.closesAt) : "—"}` }
    : state.closesAt
      ? { tone: "bg-amber-100 text-amber-800", text: `Aberto até ${fmt(state.closesAt)}` }
      : { tone: "bg-emerald-100 text-emerald-800", text: "Ativo" };

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.tone}`}>{status.text}</span>
        {canRegenerate && (
          <button type="button" className="text-xs text-slate-500 underline hover:text-slate-800" onClick={regenerate} disabled={busy}>
            {busy ? "Trocando…" : "Trocar link"}
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <input readOnly value={url} className="input min-w-0 flex-1 bg-slate-50 text-xs" aria-label="Link de acompanhamento" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn-secondary btn-sm shrink-0" onClick={copy}>
          {copied ? "✓ Copiado" : "Copiar"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#25D366] px-3 py-2 text-sm font-semibold text-white hover:brightness-95">
          Enviar no WhatsApp
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          Ver como o cliente
        </a>
      </div>
      <p className="text-xs text-slate-500">
        O cliente vê as etapas e as fotos, sem precisar de senha. Depois que a obra é concluída, o link fica aberto por {days} dias; as fotos continuam guardadas aqui.
      </p>
    </div>
  );
}
