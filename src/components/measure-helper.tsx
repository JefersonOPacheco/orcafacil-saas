"use client";

import { useState } from "react";
import { formatNumber, parseDecimal } from "@/lib/calc";

type Row = { a: string; b: string };
const OPENINGS = [
  { key: "porta", label: "Portas", area: 0.8 * 2.1, hint: "0,80 × 2,10 m" },
  { key: "janela", label: "Janelas", area: 1.2 * 1.0, hint: "1,20 × 1,00 m" },
] as const;

/**
 * Calculadora de medidas: em vez de fazer a conta de cabeça, a pessoa digita as medidas de cada parede ou cômodo.
 * m² → largura × altura (ou comprimento), descontando portas e janelas. m → soma dos trechos.
 */
export function MeasureHelper({ unit, onApply }: { unit: string; onApply: (total: string) => void }) {
  const [open, setOpen] = useState(false);
  const area = unit === "m2";
  const [rows, setRows] = useState<Row[]>([{ a: "", b: "" }]);
  const [openings, setOpenings] = useState<Record<string, number>>({ porta: 0, janela: 0 });
  if (unit !== "m2" && unit !== "m") return null;

  const gross = rows.reduce((s, r) => s + (area ? parseDecimal(r.a) * parseDecimal(r.b) : parseDecimal(r.a)), 0);
  const minus = area ? OPENINGS.reduce((s, o) => s + o.area * (openings[o.key] || 0), 0) : 0;
  const total = Math.max(0, Math.round((gross - minus) * 100) / 100);
  const set = (i: number, patch: Partial<Row>) => setRows((p) => p.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  if (!open)
    return (
      <button type="button" className="text-left text-sm font-medium text-brand hover:underline sm:col-span-3" onClick={() => setOpen(true)}>
        📐 Calcular pelas medidas {area ? "(paredes ou cômodos)" : "(trechos)"}
      </button>
    );

  return (
    <div className="rounded-xl border border-brand/30 bg-brand/5 p-3 sm:col-span-3">
      <div className="mb-2 text-sm font-semibold text-slate-800">{area ? "Medidas de cada parede ou teto (em metros)" : "Comprimento de cada trecho (em metros)"}</div>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-xs text-slate-500">{i + 1}.</span>
            <input className="input w-24 px-2 py-1.5" inputMode="decimal" placeholder={area ? "Largura" : "Metros"} aria-label={area ? `Largura ${i + 1}` : `Trecho ${i + 1}`} value={r.a} onChange={(e) => set(i, { a: e.target.value })} />
            {area && (
              <>
                <span className="text-slate-400">×</span>
                <input className="input w-24 px-2 py-1.5" inputMode="decimal" placeholder="Altura" aria-label={`Altura ${i + 1}`} value={r.b} onChange={(e) => set(i, { b: e.target.value })} />
              </>
            )}
            <span className="min-w-0 flex-1 truncate text-right text-xs tabular-nums text-slate-600">
              {area ? (parseDecimal(r.a) * parseDecimal(r.b) > 0 ? `${formatNumber(parseDecimal(r.a) * parseDecimal(r.b))} m²` : "") : ""}
            </span>
            {rows.length > 1 && (
              <button type="button" className="text-slate-400 hover:text-red-600" aria-label={`Remover medida ${i + 1}`} onClick={() => setRows((p) => p.filter((_, j) => j !== i))}>
                ✕
              </button>
            )}
          </div>
        ))}
      </div>
      <button type="button" className="mt-2 text-sm font-medium text-brand hover:underline" onClick={() => setRows((p) => [...p, { a: "", b: area ? p[p.length - 1]?.b ?? "" : "" }])}>
        + {area ? "Outra parede" : "Outro trecho"}
      </button>
      {area && (
        <div className="mt-3 flex flex-wrap gap-4 border-t border-brand/20 pt-3">
          {OPENINGS.map((o) => (
            <div key={o.key} className="flex items-center gap-2 text-sm">
              <span className="text-slate-700">
                Descontar {o.label.toLowerCase()} <span className="text-xs text-slate-500">({o.hint})</span>
              </span>
              <button type="button" className="h-7 w-7 rounded-full border border-slate-300 bg-white" aria-label={`Menos ${o.label}`} onClick={() => setOpenings((p) => ({ ...p, [o.key]: Math.max(0, (p[o.key] || 0) - 1) }))}>
                −
              </button>
              <span className="w-4 text-center tabular-nums" aria-label={`${o.label}: ${openings[o.key] || 0}`}>{openings[o.key] || 0}</span>
              <button type="button" className="h-7 w-7 rounded-full border border-slate-300 bg-white" aria-label={`Mais ${o.label}`} onClick={() => setOpenings((p) => ({ ...p, [o.key]: (p[o.key] || 0) + 1 }))}>
                +
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand/20 pt-3">
        <div className="text-sm text-slate-700">
          Total: <strong className="text-base">{formatNumber(total)} {area ? "m²" : "m"}</strong>
          {minus > 0 && <span className="text-xs text-slate-500"> (já sem {formatNumber(minus)} m² de vãos)</span>}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
            Fechar
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={!(total > 0)}
            onClick={() => {
              onApply(String(total).replace(".", ","));
              setOpen(false);
            }}
          >
            Usar {formatNumber(total)} {area ? "m²" : "m"}
          </button>
        </div>
      </div>
    </div>
  );
}
