"use client";

import { useCallback, useEffect, useState } from "react";

export type GalleryPhoto = { id: string; thumb: string; full: string; caption?: string; label?: string };

/** Grade de miniaturas que abre a foto em tela cheia (setas, deslizar e Esc). */
export function PhotoGallery({
  photos,
  onDelete,
  className = "grid grid-cols-3 gap-2 sm:grid-cols-4",
}: {
  photos: GalleryPhoto[];
  onDelete?: (id: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, go]);

  const [touchX, setTouchX] = useState<number | null>(null);
  const current = open !== null ? photos[open] : null;

  return (
    <>
      <ul className={className}>
        {photos.map((p, i) => (
          <li key={p.id} className="group relative">
            <button type="button" onClick={() => setOpen(i)} className="block aspect-square w-full overflow-hidden rounded-lg bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand" aria-label={`Abrir foto${p.caption ? `: ${p.caption}` : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumb} alt={p.caption || "Foto da obra"} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
            </button>
            {p.caption && <p className="mt-1 line-clamp-2 text-xs text-slate-600">{p.caption}</p>}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(p.id)}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-xs text-white opacity-90 hover:bg-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Apagar foto"
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto da obra"
          className="fixed inset-0 z-50 flex flex-col bg-black/95"
          onClick={close}
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX === null) return;
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            setTouchX(null);
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
            <span>
              {open! + 1} de {photos.length}
              {current.label ? ` · ${current.label}` : ""}
            </span>
            <button type="button" onClick={close} className="rounded-full px-3 py-1 text-2xl leading-none text-white hover:bg-white/10" aria-label="Fechar">
              ×
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.full} alt={current.caption || "Foto da obra"} className="max-h-full max-w-full object-contain" />
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20 sm:grid" aria-label="Anterior">
                  ‹
                </button>
                <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20 sm:grid" aria-label="Próxima">
                  ›
                </button>
              </>
            )}
          </div>
          <p className="min-h-12 px-4 py-3 text-center text-sm text-white/90" onClick={(e) => e.stopPropagation()}>
            {current.caption}
          </p>
        </div>
      )}
    </>
  );
}
