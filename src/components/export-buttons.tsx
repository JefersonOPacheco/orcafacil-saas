/** Botões de exportação (CSV e Excel). São downloads, não páginas. */
export function ExportButtons({ kind, label = "Exportar" }: { kind: string; label?: string }) {
  return (
    <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white text-sm shadow-sm">
      <span className="px-3 py-2 text-slate-500">{label}</span>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href={`/api/exportar/${kind}?formato=xlsx`} download className="border-l border-slate-200 px-3 py-2 font-semibold text-emerald-700 hover:bg-emerald-50">
        Excel
      </a>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href={`/api/exportar/${kind}?formato=csv`} download className="border-l border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50">
        CSV
      </a>
    </div>
  );
}
