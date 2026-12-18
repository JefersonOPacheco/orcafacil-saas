"use client";

import { useState } from "react";
import { PhotoGallery } from "./photo-gallery";

type Item = { id: string; assetId: string; title: string; description: string; category: string };

/** Galeria de trabalhos com filtro por categoria e foto em tela cheia. */
export function SitePortfolio({ items }: { items: Item[] }) {
  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))];
  const [cat, setCat] = useState("");
  const list = cat ? items.filter((i) => i.category === cat) : items;
  return (
    <div>
      {cats.length > 1 && (
        <div className="mb-8 flex flex-wrap justify-center gap-2" role="group" aria-label="Filtrar trabalhos">
          {["", ...cats].map((c) => (
            <button
              key={c || "todos"}
              type="button"
              aria-pressed={cat === c}
              onClick={() => setCat(c)}
              className={`site-btn border px-4 py-1.5 text-sm font-medium transition ${cat === c ? "border-brand bg-brand text-brand-contrast" : "border-slate-200 bg-white text-slate-600 hover:border-brand hover:text-brand"}`}
            >
              {c || "Todos"}
            </button>
          ))}
        </div>
      )}
      <PhotoGallery
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3"
        photos={list.map((p) => ({
          id: p.id,
          thumb: `/api/assets/${p.assetId}`,
          full: `/api/assets/${p.assetId}`,
          caption: [p.title, p.description].filter(Boolean).join(" — "),
          label: p.category,
        }))}
      />
    </div>
  );
}
