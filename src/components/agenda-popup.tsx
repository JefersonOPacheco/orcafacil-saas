"use client";

import { useEffect, useState } from "react";
import { monthAgendaAction } from "@/actions/planning";

type Data = { capacity: number; days: Record<string, { obras: string[]; propostas: string[] }> };
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/**
 * Calendário que abre por cima do orçamento (sem sair da tela): mostra os dias com obra,
 * o período deste orçamento e deixa escolher o início com um toque.
 */
export function AgendaPopup({
  open,
  onClose,
  startDate,
  endDate,
  workDays,
  budgetId,
  onPickStart,
}: {
  open: boolean;
  onClose: () => void;
  startDate: string;
  endDate: string;
  workDays: number[];
  budgetId?: string;
  onPickStart: (d: string) => void;
}) {
  const base = startDate || new Date().toISOString().slice(0, 10);
  const [ym, setYm] = useState(() => ({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }));
  const [data, setData] = useState<Data | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setData(null);
    monthAgendaAction({ month: `${ym.y}-${String(ym.m + 1).padStart(2, "0")}`, budgetId }).then((r) => alive && setData(r ?? { capacity: 1, days: {} }));
    return () => {
      alive = false;
    };
  }, [open, ym, budgetId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const first = new Date(ym.y, ym.m, 1).getDay();
  const total = new Date(ym.y, ym.m + 1, 0).getDate();
  const today = new Date();
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate());
  const move = (n: number) => {
    setSel(null);
    setYm((p) => {
      const d = new Date(p.y, p.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const inPeriod = (d: string, dow: number) => !!startDate && !!endDate && d >= startDate && d <= endDate && workDays.includes(dow);
  const info = sel ? data?.days[sel] : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Agenda das obras"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between">
          <button type="button" onClick={() => move(-1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-slate-100" aria-label="Mês anterior">
            ‹
          </button>
          <div className="text-base font-semibold text-slate-900">
            {MONTHS[ym.m]} {ym.y}
          </div>
          <button type="button" onClick={() => move(1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-slate-100" aria-label="Próximo mês">
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase text-slate-400">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
            <div key={i}>{d}</div>
          ))}
        </div>
        <div className={`mt-1 grid grid-cols-7 gap-1 ${data ? "" : "animate-pulse opacity-60"}`}>
          {Array.from({ length: first }, (_, i) => (
            <div key={`e${i}`} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const d = iso(ym.y, ym.m, i + 1);
            const dow = (first + i) % 7;
            const day = data?.days[d];
            const obras = day?.obras.length ?? 0;
            const full = obras >= (data?.capacity ?? 99);
            const mine = inPeriod(d, dow);
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSel(d === sel ? null : d)}
                aria-label={`Dia ${i + 1}${obras ? `, ${obras} ${obras === 1 ? "obra" : "obras"}` : ""}${mine ? ", período deste orçamento" : ""}`}
                className={[
                  "relative flex h-11 flex-col items-center justify-center rounded-xl text-sm tabular-nums transition",
                  full ? "bg-red-100 text-red-900" : obras ? "bg-amber-100 text-amber-900" : "text-slate-700 hover:bg-slate-100",
                  mine ? "ring-2 ring-brand ring-offset-1" : "",
                  sel === d ? "outline outline-2 outline-slate-900" : "",
                  d < todayIso ? "opacity-50" : "",
                ].join(" ")}
              >
                <span className={d === todayIso ? "font-bold text-brand" : ""}>{i + 1}</span>
                {(obras > 0 || (day?.propostas.length ?? 0) > 0) && (
                  <span className="mt-0.5 flex gap-0.5" aria-hidden>
                    {obras > 0 && <span className={`h-1.5 w-1.5 rounded-full ${full ? "bg-red-500" : "bg-amber-500"}`} />}
                    {(day?.propostas.length ?? 0) > 0 && <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-amber-100" /> Tem obra
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-red-100" /> Equipe no limite ({data?.capacity ?? "…"})
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Proposta enviada
          </span>
          {startDate && endDate && (
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded ring-2 ring-brand" /> Este orçamento
            </span>
          )}
        </div>

        {sel && (
          <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm">
            <div className="font-semibold text-slate-900">
              {Number(sel.slice(8))} de {MONTHS[Number(sel.slice(5, 7)) - 1].toLowerCase()}
            </div>
            {info?.obras.length ? (
              <ul className="mt-1 space-y-0.5 text-slate-700">
                {info.obras.map((o, i) => (
                  <li key={i}>🏗️ {o}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-slate-500">Nenhuma obra neste dia.</p>
            )}
            {!!info?.propostas.length && <p className="mt-1 text-xs text-sky-700">Proposta enviada: {info.propostas.join(", ")}</p>}
            {sel >= todayIso && (
              <button
                type="button"
                className="btn-primary mt-3 w-full"
                onClick={() => {
                  onPickStart(sel);
                  onClose();
                }}
              >
                Começar a obra neste dia
              </button>
            )}
          </div>
        )}

        <button type="button" className="btn-secondary mt-4 w-full" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
}
