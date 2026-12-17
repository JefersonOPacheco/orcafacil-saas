import { formatMoney } from "@/lib/calc";

/** Gráfico de barras simples em SVG (sem bibliotecas). */
export function MonthlyChart({ data }: { data: { label: string; created: number; won: number; wonTotal: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.created));
  const W = 560;
  const H = 180;
  const pad = 24;
  const slot = (W - pad * 2) / data.length;
  const bw = Math.min(22, slot / 3);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" role="img" aria-label="Orçamentos criados e aceitos por mês">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad} x2={W - pad} y1={y(max * t)} y2={y(max * t)} stroke="#e2e8f0" strokeDasharray={t ? "3 3" : undefined} />
            <text x={pad - 6} y={y(max * t) + 4} fontSize="10" textAnchor="end" fill="#94a3b8">
              {Math.round(max * t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad + slot * i + slot / 2;
          return (
            <g key={d.label}>
              <rect x={cx - bw - 1} y={y(d.created)} width={bw} height={H - pad - y(d.created)} rx="3" fill="rgb(var(--brand) / 0.25)">
                <title>{`${d.created} criados`}</title>
              </rect>
              <rect x={cx + 1} y={y(d.won)} width={bw} height={H - pad - y(d.won)} rx="3" fill="#10b981">
                <title>{`${d.won} aceitos · ${formatMoney(d.wonTotal)}`}</title>
              </rect>
              <text x={cx} y={H - 6} fontSize="11" textAnchor="middle" fill="#64748b">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand/25" /> Criados
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Aceitos pelo cliente
        </span>
      </div>
    </div>
  );
}
