"use client";

import { useState } from "react";
import { formatMoney, parseDecimal, unitShort } from "@/lib/calc";

type Svc = { id: string; name: string; unit: string; priceCents: number };

/** Simulador do topo do site: estimativa na hora e atalho para o pedido de orçamento já preenchido. */
export function SiteCalculator({ services, title, note, pricePrefix, cta }: { services: Svc[]; title: string; note: string; pricePrefix: string; cta: string }) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [qty, setQty] = useState("");
  const svc = services.find((s) => s.id === serviceId) ?? services[0];
  const q = parseDecimal(qty);
  const total = svc && q > 0 ? Math.round(q * svc.priceCents) : 0;
  const field = "site-rounded w-full border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  function go() {
    window.dispatchEvent(new CustomEvent("orcafacil:prefill", { detail: { serviceId: svc?.id, quantity: q > 0 ? qty : "" } }));
    document.getElementById("orcamento")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!svc) return null;
  return (
    <div className="site-rounded bg-white p-6 text-slate-800 shadow-2xl ring-1 ring-black/5 sm:p-7">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-brand/10">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
            <rect x="5" y="3" width="14" height="18" rx="2" />
            <path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h8" />
          </svg>
        </span>
        Simulação grátis
      </div>
      <h2 className="mt-2 font-heading text-xl font-bold text-slate-900">{title}</h2>
      <label className="mt-4 block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Serviço</span>
        <select className={field} value={svc.id} onChange={(e) => setServiceId(e.target.value)}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Medida ({unitShort(svc.unit)})</span>
        <input className={field} inputMode="decimal" placeholder={svc.unit === "m2" ? "Ex.: 20" : "Ex.: 10"} value={qty} onChange={(e) => setQty(e.target.value)} aria-describedby="calc-result" />
      </label>
      <div id="calc-result" aria-live="polite" className="site-rounded mt-4 bg-slate-50 px-4 py-3">
        {total > 0 ? (
          <>
            <div className="text-xs text-slate-500">{pricePrefix ? `Estimativa ${pricePrefix}` : "Estimativa"}</div>
            <div className="font-heading text-3xl font-bold text-brand">{formatMoney(total)}</div>
            <div className="text-xs text-slate-500">
              {formatMoney(svc.priceCents)}/{unitShort(svc.unit)} × {qty} {unitShort(svc.unit)}
            </div>
          </>
        ) : (
          <div className="py-2 text-sm text-slate-500">
            Digite a medida para ver o valor. A partir de <strong className="text-slate-800">{formatMoney(svc.priceCents)}</strong>/{unitShort(svc.unit)}.
          </div>
        )}
      </div>
      <button type="button" onClick={go} className="site-btn mt-4 w-full bg-brand px-5 py-3.5 font-semibold text-brand-contrast shadow-lg shadow-brand/20 transition hover:-translate-y-0.5 hover:bg-brand-dark">
        {cta}
      </button>
      {note && <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">{note}</p>}
    </div>
  );
}
