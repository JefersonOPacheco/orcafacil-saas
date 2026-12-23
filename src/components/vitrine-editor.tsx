"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveVitrineAction } from "@/actions/vitrine";
import type { Vitrine } from "@/lib/vitrine-schema";
import { applyMask } from "@/components/masked-input";

function T({ label, value, onChange, area, hint, max }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; hint?: string; max?: number }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {area ? <textarea className="input min-h-20" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} /> : <input className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 p-5">
      <h3 className="mb-4 font-semibold">{title}</h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function VitrineEditor({ initial }: { initial: Vitrine }) {
  const [v, setV] = useState<Vitrine>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const up = <K extends keyof Vitrine>(k: K, patch: Partial<Vitrine[K]>) => setV({ ...v, [k]: { ...(v[k] as object), ...patch } as Vitrine[K] });
  const plans = v.plans.items;
  const setPlan = (i: number, patch: Partial<(typeof plans)[number]>) => up("plans", { items: plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  return (
    <div className="space-y-5">
      <Box title="Seu contato (aparece nos botões da página)">
        <div className="grid gap-4 sm:grid-cols-2">
          <T label="WhatsApp (com DDD)" value={v.contact.whatsapp} onChange={(x) => up("contact", { whatsapp: applyMask("phone", x) })} hint="Ex.: 11 99999-9999. Sem ele, o botão de WhatsApp não aparece." />
          <T label="E-mail de contato" value={v.contact.email} onChange={(x) => up("contact", { email: x })} />
          <T label="Instagram (link)" value={v.contact.instagram} onChange={(x) => up("contact", { instagram: x })} />
          <T label="Mensagem que já vem escrita no WhatsApp" value={v.contact.whatsappMessage} onChange={(x) => up("contact", { whatsappMessage: x })} />
        </div>
      </Box>

      <Box title="Marca e topo">
        <div className="grid gap-4 sm:grid-cols-2">
          <T label="Nome do produto" value={v.brand.name} onChange={(x) => up("brand", { name: x })} max={40} />
          <T label="Frase curta" value={v.brand.tagline} onChange={(x) => up("brand", { tagline: x })} max={80} />
        </div>
        <label className="flex items-center gap-3">
          <input type="color" value={v.brand.color} onChange={(e) => up("brand", { color: e.target.value })} className="h-10 w-14 cursor-pointer rounded border border-slate-200" aria-label="Cor da marca" />
          <span className="text-sm">
            <span className="font-medium">Cor da marca</span>
            <span className="block text-xs text-slate-500">Usada no login e no app instalado no celular.</span>
          </span>
        </label>
        <T label="Selo acima do título" value={v.hero.badge} onChange={(x) => up("hero", { badge: x })} max={60} />
        <T label="Título" value={v.hero.title} onChange={(x) => up("hero", { title: x })} max={120} />
        <T label="Subtítulo" area value={v.hero.subtitle} onChange={(x) => up("hero", { subtitle: x })} max={300} />
        <div className="grid gap-4 sm:grid-cols-3">
          <T label="Botão principal" value={v.hero.ctaPrimary} onChange={(x) => up("hero", { ctaPrimary: x })} max={40} />
          <T label="Botão do site de exemplo" value={v.hero.ctaSecondary} onChange={(x) => up("hero", { ctaSecondary: x })} max={40} />
          <label className="block">
            <span className="label">Empresa usada como exemplo</span>
            <input className="input" value={v.demoSlug} onChange={(e) => setV({ ...v, demoSlug: e.target.value })} />
            <span className="mt-1 block text-xs text-slate-500">Endereço (slug) de uma empresa ativa. Ex.: demo</span>
          </label>
        </div>
      </Box>

      <Box title="Problemas que o sistema resolve">
        {v.pains.map((p, i) => (
          <div key={i} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
            <input className="input" value={p.title} placeholder="Título" onChange={(e) => setV({ ...v, pains: v.pains.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
            <input className="input sm:col-span-2" value={p.text} placeholder="Explicação" onChange={(e) => setV({ ...v, pains: v.pains.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
          </div>
        ))}
      </Box>

      <Box title="Planos e preços">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4" checked={v.plans.show} onChange={(e) => up("plans", { show: e.target.checked })} /> Mostrar planos na página
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <T label="Título" value={v.plans.title} onChange={(x) => up("plans", { title: x })} />
          <T label="Subtítulo" value={v.plans.subtitle} onChange={(x) => up("plans", { subtitle: x })} />
        </div>
        <T label="Observação abaixo dos planos" value={v.plans.note} onChange={(x) => up("plans", { note: x })} />
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((p, i) => (
            <div key={i} className={`space-y-2 rounded-lg border p-3 ${p.highlight ? "border-brand bg-brand/5" : "border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">Plano {i + 1}</span>
                <button type="button" className="text-xs text-red-600" onClick={() => up("plans", { items: plans.filter((_, j) => j !== i) })}>
                  Remover
                </button>
              </div>
              <input className="input" value={p.name} placeholder="Nome" onChange={(e) => setPlan(i, { name: e.target.value })} />
              <div className="flex gap-2">
                <input className="input" value={p.price} placeholder="Preço (vazio = Sob consulta)" onChange={(e) => setPlan(i, { price: e.target.value })} />
                <input className="input w-24" value={p.period} placeholder="/mês" onChange={(e) => setPlan(i, { period: e.target.value })} />
              </div>
              <input className="input text-xs" value={p.description} placeholder="Para quem é" onChange={(e) => setPlan(i, { description: e.target.value })} />
              <textarea
                className="input min-h-28 text-xs"
                value={p.features.join("\n")}
                placeholder="Um item por linha"
                onChange={(e) => setPlan(i, { features: e.target.value.split("\n").slice(0, 10) })}
              />
              <input className="input text-xs" value={p.cta} placeholder="Texto do botão" onChange={(e) => setPlan(i, { cta: e.target.value })} />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={p.highlight} onChange={(e) => setPlan(i, { highlight: e.target.checked })} /> Destacar como “mais escolhido”
              </label>
            </div>
          ))}
        </div>
        {plans.length < 4 && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => up("plans", { items: [...plans, { name: "Novo plano", price: "", period: "/mês", description: "", features: [], highlight: false, cta: "Quero este" }] })}>
            + Plano
          </button>
        )}
        <p className="text-xs text-slate-500">Dica: preço como “R$ 97” ou “97”. Deixe vazio para mostrar “Sob consulta”.</p>
      </Box>

      <Box title="Serviços à parte (abaixo dos planos)">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4" checked={v.extras.show} onChange={(e) => up("extras", { show: e.target.checked })} /> Mostrar na página
        </label>
        <T label="Título" value={v.extras.title} onChange={(x) => up("extras", { title: x })} />
        {v.extras.items.map((x, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_140px_auto]">
            <input className="input" value={x.name} placeholder="Nome (ex.: +5 usuários)" onChange={(e) => up("extras", { items: v.extras.items.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)) })} />
            <input className="input" value={x.price} placeholder="Preço (vazio = sob consulta)" onChange={(e) => up("extras", { items: v.extras.items.map((y, j) => (j === i ? { ...y, price: e.target.value } : y)) })} />
            <button type="button" className="text-xs text-red-600" onClick={() => up("extras", { items: v.extras.items.filter((_, j) => j !== i) })}>
              Remover
            </button>
            <textarea className="input sm:col-span-3" value={x.description} placeholder="Descrição" onChange={(e) => up("extras", { items: v.extras.items.map((y, j) => (j === i ? { ...y, description: e.target.value } : y)) })} />
          </div>
        ))}
        {v.extras.items.length < 6 && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => up("extras", { items: [...v.extras.items, { name: "", price: "", description: "" }] })}>
            + Serviço
          </button>
        )}
      </Box>

      <Box title="Depoimentos de clientes">
        <p className="text-sm text-slate-500">A seção só aparece na página quando houver pelo menos um depoimento. Use depoimentos reais, com autorização do cliente.</p>
        <T label="Título da seção" value={v.testimonials.title} onChange={(x) => up("testimonials", { title: x })} />
        {v.testimonials.items.map((d, i) => {
          const set = (patch: Partial<typeof d>) => up("testimonials", { items: v.testimonials.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          return (
            <div key={i} className="relative space-y-2 rounded-lg bg-slate-50 p-3 pr-10">
              <button type="button" className="absolute right-3 top-3 text-slate-400 hover:text-red-600" onClick={() => up("testimonials", { items: v.testimonials.items.filter((_, j) => j !== i) })} aria-label="Remover depoimento">
                ✕
              </button>
              <div className="grid gap-2 sm:grid-cols-3">
                <input className="input" value={d.name} placeholder="Nome (ex.: Carlos Lima)" onChange={(e) => set({ name: e.target.value })} />
                <input className="input" value={d.role} placeholder="Empresa (ex.: CL Drywall)" onChange={(e) => set({ role: e.target.value })} />
                <input className="input" value={d.city} placeholder="Cidade (ex.: Campinas/SP)" onChange={(e) => set({ city: e.target.value })} />
              </div>
              <textarea className="input min-h-16" value={d.text} placeholder="O que ele disse sobre o sistema" onChange={(e) => set({ text: e.target.value })} />
              <label className="flex items-center gap-2 text-sm">
                Estrelas
                <select className="input w-24" value={d.stars} onChange={(e) => set({ stars: Number(e.target.value) })}>
                  {[5, 4, 3].map((n) => (
                    <option key={n} value={n}>
                      {"★".repeat(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
        {v.testimonials.items.length < 9 && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => up("testimonials", { items: [...v.testimonials.items, { name: "", role: "", city: "", text: "", stars: 5 }] })}>
            + Depoimento
          </button>
        )}
      </Box>

      <Box title="Perguntas frequentes">
        {v.faq.map((f, i) => (
          <div key={i} className="relative space-y-2 rounded-lg bg-slate-50 p-3 pr-10">
            <button type="button" className="absolute right-3 top-3 text-slate-400 hover:text-red-600" onClick={() => setV({ ...v, faq: v.faq.filter((_, j) => j !== i) })} aria-label="Remover">
              ✕
            </button>
            <input className="input" value={f.q} placeholder="Pergunta" onChange={(e) => setV({ ...v, faq: v.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
            <textarea className="input min-h-16" value={f.a} placeholder="Resposta" onChange={(e) => setV({ ...v, faq: v.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
          </div>
        ))}
        {v.faq.length < 12 && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => setV({ ...v, faq: [...v.faq, { q: "", a: "" }] })}>
            + Pergunta
          </button>
        )}
      </Box>

      <Box title="Chamada final e formulário">
        <T label="Título" value={v.finalCta.title} onChange={(x) => up("finalCta", { title: x })} />
        <T label="Texto" area value={v.finalCta.subtitle} onChange={(x) => up("finalCta", { subtitle: x })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <T label="Texto do botão" value={v.finalCta.button} onChange={(x) => up("finalCta", { button: x })} />
          <T label="Mensagem após enviar" value={v.finalCta.success} onChange={(x) => up("finalCta", { success: x })} />
        </div>
      </Box>

      <Box title="Google">
        <T label="Título no Google" value={v.seo.title} onChange={(x) => up("seo", { title: x })} max={80} />
        <T label="Descrição no Google" area value={v.seo.description} onChange={(x) => up("seo", { description: x })} max={200} />
      </Box>

      <div className="sticky bottom-0 z-10 flex items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-5 py-3 shadow-sm backdrop-blur">
        <button
          type="button"
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveVitrineAction(v);
              setMsg(r.ok ? { ok: true, text: "Salvo! A página de vendas já está atualizada." } : { ok: false, text: r.error });
              if (r.ok) router.refresh();
            })
          }
        >
          {pending ? "Salvando..." : "Salvar página de vendas"}
        </button>
        <a href="/" target="_blank" className="btn-secondary">
          Ver página ↗
        </a>
        {msg && <span className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{msg.text}</span>}
      </div>
    </div>
  );
}
