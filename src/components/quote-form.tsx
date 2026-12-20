"use client";

import { unitShort } from "@/lib/calc";

import { useEffect, useState } from "react";
import { quoteRequestAction } from "@/actions/budgets";
import { useFormAction } from "./forms";
import { MaskedInput } from "@/components/masked-input";

function Submit({ text, pending }: { text: string; pending: boolean }) {
  return (
    <button className="site-btn w-full bg-brand px-6 py-3.5 text-base font-semibold text-brand-contrast transition hover:bg-brand-dark disabled:opacity-60" disabled={pending}>
      {pending ? "Enviando..." : text}
    </button>
  );
}

export function QuoteForm({
  slug,
  services,
  buttonText,
  successMessage,
  whatsapp,
}: {
  slug: string;
  services: { id: string; name: string; unit: string }[];
  buttonText: string;
  successMessage: string;
  whatsapp: string;
}) {
  const [bound] = useState(() => quoteRequestAction.bind(null, slug));
  const { state, onSubmit, pending } = useFormAction(bound);
  const [unknown, setUnknown] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [quantity, setQuantity] = useState("");
  const unit = services.find((s) => s.id === serviceId)?.unit ?? "m2";

  // O simulador do topo preenche o serviço e a medida aqui.
  useEffect(() => {
    const onPrefill = (e: Event) => {
      const d = (e as CustomEvent<{ serviceId?: string; quantity?: string }>).detail ?? {};
      if (d.serviceId && services.some((s) => s.id === d.serviceId)) setServiceId(d.serviceId);
      if (d.quantity) {
        setQuantity(d.quantity);
        setUnknown(false);
      }
    };
    window.addEventListener("orcafacil:prefill", onPrefill);
    return () => window.removeEventListener("orcafacil:prefill", onPrefill);
  }, [services]);

  if (state?.ok) {
    return (
      <div className="site-rounded border border-emerald-200 bg-emerald-50 p-8 text-center text-emerald-900">
        <div className="text-2xl">✓</div>
        <p className="mt-2 text-lg font-semibold">{successMessage}</p>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="site-btn mt-4 inline-block bg-[#25D366] px-5 py-2.5 font-semibold text-white">
            Falar agora no WhatsApp
          </a>
        )}
      </div>
    );
  }

  const field = "site-rounded w-full border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      {/* armadilha para robôs: invisível para pessoas */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Seu nome *</span>
        <input name="name" required maxLength={120} autoComplete="name" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">WhatsApp / telefone *</span>
        <MaskedInput mask="phone" name="phone" required autoComplete="tel" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">E-mail</span>
        <input name="email" type="email" autoComplete="email" maxLength={120} className={field} />
      </label>
      {services.length > 0 && (
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Serviço</span>
          <select name="serviceId" className={field} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            <option value="">Não sei / outro</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Medida aproximada ({unitShort(unit)})</span>
          <input
            name="quantity"
            inputMode="decimal"
            disabled={unknown}
            value={unknown ? "" : quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder={unknown ? "Vamos medir para você" : "Ex.: 25"}
            className={field}
          />
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" name="unknownQuantity" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} /> Não sei a medida
        </label>
      </div>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Cidade / bairro</span>
        <input name="city" maxLength={80} className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Conte um pouco do projeto</span>
        <textarea name="message" rows={4} maxLength={2000} className={field} />
      </label>
      {state && !state.ok && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <Submit text={buttonText} pending={pending} />
        <p className="mt-2 text-center text-xs text-slate-500">Seus dados são usados apenas para responder ao seu pedido.</p>
      </div>
    </form>
  );
}
