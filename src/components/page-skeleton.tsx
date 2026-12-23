/** Esqueleto mostrado na hora em que a pessoa clica num menu, enquanto a página carrega. */
export function PageSkeleton() {
  return (
    <div className="animate-pulse" role="status" aria-label="Carregando">
      <div className="h-7 w-56 rounded-lg bg-slate-200" />
      <div className="mt-2 h-4 w-80 max-w-full rounded bg-slate-200/70" />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white ring-1 ring-slate-200" />
        ))}
      </div>
      <div className="mt-6 space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-4 rounded bg-slate-100" style={{ width: `${92 - i * 9}%` }} />
        ))}
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
