"use client";

import { leadAction } from "@/actions/vitrine";
import { useFormAction } from "./forms";
import { MaskedInput } from "@/components/masked-input";

export function LeadForm({ button, success, whatsapp, refSlug }: { button: string; success: string; whatsapp: string; refSlug?: string }) {
  const { state, onSubmit, pending } = useFormAction(leadAction);
  if (state?.ok) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-slate-800 shadow-xl">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-2xl text-emerald-600">✓</div>
        <p className="mt-4 text-lg font-semibold">{success}</p>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn mt-5 bg-[#25D366] px-5 py-2.5 text-white hover:bg-[#1ebe57]">
            Prefiro falar agora no WhatsApp
          </a>
        )}
      </div>
    );
  }
  const f = "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl bg-white p-6 text-left shadow-xl sm:grid-cols-2 sm:p-8">
      {refSlug && <input type="hidden" name="ref" value={refSlug} />}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Seu nome *</span>
        <input name="name" required maxLength={100} autoComplete="name" className={f} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">WhatsApp *</span>
        <MaskedInput mask="phone" name="phone" required autoComplete="tel" className={f} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Empresa</span>
        <input name="company" maxLength={100} autoComplete="organization" className={f} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">E-mail</span>
        <input name="email" type="email" maxLength={120} autoComplete="email" className={f} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Quantas pessoas na equipe?</span>
        <select name="teamSize" className={f} defaultValue="">
          <option value="">Escolha…</option>
          <option value="1">Só eu</option>
          <option value="2-5">2 a 5</option>
          <option value="6-15">6 a 15</option>
          <option value="16+">Mais de 15</option>
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Cidade</span>
        <input name="city" maxLength={80} className={f} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-medium text-slate-700">Que serviços sua empresa faz? (opcional)</span>
        <textarea name="message" rows={3} maxLength={1000} className={f} placeholder="Ex.: drywall e gesso, uns 20 orçamentos por mês" />
      </label>
      {state && !state.ok && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <button disabled={pending} className="w-full rounded-lg bg-blue-600 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Enviando..." : button}
        </button>
        <p className="mt-2 text-center text-xs text-slate-500">Sem compromisso. Usamos seu contato só para falar sobre o sistema.</p>
      </div>
    </form>
  );
}
