"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveContentAction, saveThemeAction } from "@/actions/site";
import { FONT_OPTIONS, themeCssVars, type FontKey, type SiteContent, type Theme } from "@/lib/site-schema";
import { cn } from "./ui";
import { applyMask } from "@/components/masked-input";

function useSaver(fn: (p: unknown) => Promise<{ ok: boolean; error?: string }>) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const save = (payload: unknown) =>
    start(async () => {
      const r = await fn(payload);
      setMsg(r.ok ? { ok: true, text: "Salvo! O site já está atualizado." } : { ok: false, text: r.error ?? "Erro" });
      if (r.ok) router.refresh();
    });
  return { msg, pending, save };
}

function SaveBar({ pending, msg, onSave, label = "Salvar" }: { pending: boolean; msg: { ok: boolean; text: string } | null; onSave: () => void; label?: string }) {
  return (
    <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 lg:bottom-0 -mb-5 mt-6 flex items-center gap-3 rounded-b-xl border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
      <button type="button" className="btn-primary" onClick={onSave} disabled={pending}>
        {pending ? "Salvando..." : label}
      </button>
      {msg && <span className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{msg.text}</span>}
    </div>
  );
}

/* ------------------------------- Tema -------------------------------- */

const PRESETS: { name: string; primary: string; accent: string; dark: string }[] = [
  { name: "Azul", primary: "#1d4ed8", accent: "#f59e0b", dark: "#0f172a" },
  { name: "Verde", primary: "#047857", accent: "#facc15", dark: "#052e2b" },
  { name: "Laranja", primary: "#ea580c", accent: "#0ea5e9", dark: "#1c1917" },
  { name: "Grafite", primary: "#334155", accent: "#eab308", dark: "#020617" },
  { name: "Vinho", primary: "#9f1239", accent: "#f59e0b", dark: "#1f0a12" },
  { name: "Roxo", primary: "#6d28d9", accent: "#22d3ee", dark: "#1e1036" },
];

export function ThemeEditor({ initial, companyName, logoUrl }: { initial: Theme; companyName: string; logoUrl: string | null }) {
  const [t, setT] = useState<Theme>(initial);
  const { msg, pending, save } = useSaver(saveThemeAction);
  const vars = themeCssVars(t) as React.CSSProperties;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <div>
          <div className="label">Combinações prontas</div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} type="button" onClick={() => setT({ ...t, primary: p.primary, accent: p.accent, dark: p.dark })} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:border-slate-400">
                <span className="h-4 w-4 rounded-full" style={{ background: p.primary }} />
                <span className="h-4 w-4 rounded-full" style={{ background: p.accent }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {(
            [
              ["primary", "Cor principal"],
              ["accent", "Cor de destaque"],
              ["dark", "Cor escura (rodapé)"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="block">
              <span className="label">{label}</span>
              <div className="flex items-center gap-2">
                <input type="color" value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} className="h-10 w-12 cursor-pointer rounded border border-slate-300" />
                <input className="input font-mono text-xs" value={t[k]} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && setT({ ...t, [k]: e.target.value })} />
              </div>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Fonte dos títulos</span>
            <select className="input" value={t.headingFont} onChange={(e) => setT({ ...t, headingFont: e.target.value as FontKey })}>
              {Object.entries(FONT_OPTIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Fonte do texto</span>
            <select className="input" value={t.font} onChange={(e) => setT({ ...t, font: e.target.value as FontKey })}>
              {Object.entries(FONT_OPTIONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Cantos</span>
            <select className="input" value={t.radius} onChange={(e) => setT({ ...t, radius: e.target.value as Theme["radius"] })}>
              <option value="reto">Retos</option>
              <option value="suave">Suaves</option>
              <option value="arredondado">Arredondados</option>
            </select>
          </label>
          <label className="block">
            <span className="label">Escurecer foto do topo: {t.heroOverlay}%</span>
            <input type="range" min={0} max={90} step={5} value={t.heroOverlay} onChange={(e) => setT({ ...t, heroOverlay: Number(e.target.value) })} className="w-full" />
          </label>
        </div>
        <SaveBar pending={pending} msg={msg} onSave={() => save(t)} label="Salvar aparência" />
      </div>

      <div style={vars} className="overflow-hidden rounded-xl border border-slate-200 font-site">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-400 px-4 py-2 bg-slate-50 border-b">Prévia</div>
        <div className="flex items-center justify-between bg-white px-4 py-3">
          <div className="flex items-center gap-2 font-heading font-bold">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-7" />
            ) : (
              companyName
            )}
          </div>
          <span className="site-btn bg-brand px-3 py-1.5 text-xs font-semibold text-brand-contrast">Pedir orçamento</span>
        </div>
        <div className="bg-brand px-6 py-10 text-brand-contrast">
          <span className="site-btn bg-accent px-2 py-0.5 text-xs font-semibold text-accent-contrast">Destaque</span>
          <div className="mt-3 font-heading text-2xl font-bold">Seu projeto feito com qualidade</div>
          <p className="mt-2 text-sm opacity-90">Texto de apresentação da empresa.</p>
          <span className="site-btn mt-4 inline-block bg-white px-4 py-2 text-sm font-semibold text-brand">Botão</span>
        </div>
        <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4">
          {[1, 2].map((i) => (
            <div key={i} className="site-rounded border border-slate-200 bg-white p-3">
              <div className="font-heading text-sm font-semibold">Serviço {i}</div>
              <div className="text-lg font-bold text-brand">R$ 65/m²</div>
            </div>
          ))}
        </div>
        <div className="px-4 py-3 text-xs text-white/80" style={{ background: "rgb(var(--site-dark))" }}>
          Rodapé · {companyName}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Textos ------------------------------- */

function TextIn({ label, value, onChange, area, max, hint }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; max?: number; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {area ? (
        <textarea className="input min-h-20" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="h-4 w-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Block({ title, show, onShow, children }: { title: string; show?: boolean; onShow?: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-xl border border-slate-200 p-5", show === false && "bg-slate-50")}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {onShow && <Toggle label="Mostrar no site" checked={!!show} onChange={onShow} />}
      </div>
      <div className={cn("space-y-4", show === false && "opacity-60")}>{children}</div>
    </section>
  );
}

function StringList({ label, values, onChange, max, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; max: number; placeholder?: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="space-y-2">
        {values.map((v, i) => (
          <div key={i} className="flex gap-2">
            <input className="input" value={v} placeholder={placeholder} onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="px-2 text-slate-400 hover:text-red-600" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label="Remover">
              ✕
            </button>
          </div>
        ))}
      </div>
      {values.length < max && (
        <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => onChange([...values, ""])}>
          + Adicionar
        </button>
      )}
    </div>
  );
}

function ObjList<T extends Record<string, string>>({
  values,
  onChange,
  max,
  fields,
  empty,
  addLabel,
}: {
  values: T[];
  onChange: (v: T[]) => void;
  max: number;
  fields: { key: keyof T; label: string; area?: boolean }[];
  empty: T;
  addLabel: string;
}) {
  return (
    <div className="space-y-3">
      {values.map((v, i) => (
        <div key={i} className="relative rounded-lg border border-slate-200 bg-white p-3">
          <button type="button" className="absolute right-2 top-2 text-slate-400 hover:text-red-600" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label="Remover">
            ✕
          </button>
          <div className="grid gap-3 pr-6 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={String(f.key)} className={f.area ? "sm:col-span-2" : ""}>
                <TextIn label={f.label} area={f.area} value={v[f.key] ?? ""} onChange={(val) => onChange(values.map((x, j) => (j === i ? { ...x, [f.key]: val } : x)))} />
              </div>
            ))}
          </div>
        </div>
      ))}
      {values.length < max && (
        <button type="button" className="btn-secondary btn-sm" onClick={() => onChange([...values, { ...empty }])}>
          {addLabel}
        </button>
      )}
    </div>
  );
}

export function ContentEditor({ initial, only }: { initial: SiteContent; only?: "contact" }) {
  const [c, setC] = useState<SiteContent>(initial);
  const { msg, pending, save } = useSaver(saveContentAction);
  const up = <K extends keyof SiteContent>(k: K, patch: Partial<SiteContent[K]>) => setC({ ...c, [k]: { ...c[k], ...patch } });

  if (only === "contact") {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Telefone" value={c.contact.phone} onChange={(v) => up("contact", { phone: applyMask("phone", v) })} />
          <TextIn label="WhatsApp (com DDD)" value={c.contact.whatsapp} onChange={(v) => up("contact", { whatsapp: applyMask("phone", v) })} hint="O cliente chama a empresa por aqui na proposta." />
          <TextIn label="E-mail" value={c.contact.email} onChange={(v) => up("contact", { email: v })} />
          <TextIn label="Horário de atendimento" value={c.contact.hours} onChange={(v) => up("contact", { hours: v })} />
          <TextIn label="Endereço" value={c.contact.address} onChange={(v) => up("contact", { address: v })} />
          <TextIn label="Cidade / região atendida" value={c.contact.city} onChange={(v) => up("contact", { city: v })} />
        </div>
        <SaveBar pending={pending} msg={msg} onSave={() => save(c)} label="Salvar contato" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Block title="Topo da página">
        <TextIn label="Selo (texto pequeno acima do título)" value={c.hero.badge} onChange={(v) => up("hero", { badge: v })} max={60} />
        <TextIn label="Título principal" value={c.hero.title} onChange={(v) => up("hero", { title: v })} max={120} />
        <TextIn label="Subtítulo" area value={c.hero.subtitle} onChange={(v) => up("hero", { subtitle: v })} max={300} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Botão principal" value={c.hero.ctaPrimary} onChange={(v) => up("hero", { ctaPrimary: v })} max={40} />
          <TextIn label="Botão secundário" value={c.hero.ctaSecondary} onChange={(v) => up("hero", { ctaSecondary: v })} max={40} />
        </div>
        <StringList label="Vantagens (até 4)" values={c.hero.highlights} onChange={(v) => up("hero", { highlights: v })} max={4} placeholder="Ex.: Orçamento em 24h" />
      </Block>

      <Block title="Simulador de preço (no topo)" show={c.calculator.show} onShow={(v) => up("calculator", { show: v })}>
        <p className="text-xs text-slate-500">O visitante escolhe o serviço, digita a metragem e vê a estimativa na hora; o botão leva ao pedido de orçamento já preenchido. Usa os preços de “Serviços e materiais” e só aparece com os preços visíveis no site.</p>
        <TextIn label="Título" value={c.calculator.title} onChange={(v) => up("calculator", { title: v })} max={80} />
        <TextIn label="Observação abaixo do botão" value={c.calculator.note} onChange={(v) => up("calculator", { note: v })} max={200} />
      </Block>

      <Block title="Números da empresa" show={c.stats.show} onShow={(v) => up("stats", { show: v })}>
        <p className="text-xs text-slate-500">Aparecem logo abaixo do topo. Use só números reais (ex.: 350 + obras entregues, 12 anos, 1 ano de garantia). Itens sem número não aparecem.</p>
        <ObjList values={c.stats.items} onChange={(v) => up("stats", { items: v })} max={4} empty={{ value: "", label: "" }} addLabel="+ Número" fields={[{ key: "value", label: "Número (ex.: 350+)" }, { key: "label", label: "Texto (ex.: obras entregues)" }]} />
      </Block>

      <Block title="Serviços" show={c.services.show} onShow={(v) => up("services", { show: v })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Título" value={c.services.title} onChange={(v) => up("services", { title: v })} />
          <TextIn label="Subtítulo" value={c.services.subtitle} onChange={(v) => up("services", { subtitle: v })} />
        </div>
        <Toggle label="Mostrar preços no site" checked={c.services.showPrices} onChange={(v) => up("services", { showPrices: v })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Texto antes do preço" value={c.services.pricePrefix} onChange={(v) => up("services", { pricePrefix: v })} hint='Ex.: "a partir de" (deixe vazio para não mostrar)' />
          <TextIn label="Observação abaixo dos preços" value={c.services.priceNote} onChange={(v) => up("services", { priceNote: v })} />
        </div>
        <p className="text-xs text-slate-500">Os serviços e preços em si são editados em “Serviços e materiais”.</p>
      </Block>

      <Block title="Diferenciais" show={c.benefits.show} onShow={(v) => up("benefits", { show: v })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Título" value={c.benefits.title} onChange={(v) => up("benefits", { title: v })} />
          <TextIn label="Subtítulo" value={c.benefits.subtitle} onChange={(v) => up("benefits", { subtitle: v })} />
        </div>
        <ObjList values={c.benefits.items} onChange={(v) => up("benefits", { items: v })} max={6} empty={{ title: "", text: "" }} addLabel="+ Diferencial" fields={[{ key: "title", label: "Diferencial" }, { key: "text", label: "Explicação", area: true }]} />
      </Block>

      <Block title="“Tudo pelo celular” (proposta online e acompanhamento da obra)" show={c.digital.show} onShow={(v) => up("digital", { show: v })}>
        <p className="text-xs text-slate-500">Mostra ao cliente que ele recebe a proposta no celular, aprova com assinatura digital e acompanha a obra com fotos — tudo isso já funciona no sistema.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Título" value={c.digital.title} onChange={(v) => up("digital", { title: v })} />
          <TextIn label="Subtítulo" value={c.digital.subtitle} onChange={(v) => up("digital", { subtitle: v })} />
        </div>
      </Block>

      <Block title="Como funciona" show={c.steps.show} onShow={(v) => up("steps", { show: v })}>
        <TextIn label="Título" value={c.steps.title} onChange={(v) => up("steps", { title: v })} />
        <ObjList values={c.steps.items} onChange={(v) => up("steps", { items: v })} max={6} empty={{ title: "", text: "" }} addLabel="+ Passo" fields={[{ key: "title", label: "Passo" }, { key: "text", label: "Explicação", area: true }]} />
      </Block>

      <Block title="Portfólio" show={c.portfolio.show} onShow={(v) => up("portfolio", { show: v })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Título" value={c.portfolio.title} onChange={(v) => up("portfolio", { title: v })} />
          <TextIn label="Subtítulo" value={c.portfolio.subtitle} onChange={(v) => up("portfolio", { subtitle: v })} />
        </div>
        <p className="text-xs text-slate-500">As fotos são enviadas na aba “Imagens”.</p>
      </Block>

      <Block title="Sobre a empresa" show={c.about.show} onShow={(v) => up("about", { show: v })}>
        <TextIn label="Título" value={c.about.title} onChange={(v) => up("about", { title: v })} />
        <TextIn label="Texto" area value={c.about.text} onChange={(v) => up("about", { text: v })} max={1500} />
        <StringList label="Pontos fortes (até 6)" values={c.about.bullets} onChange={(v) => up("about", { bullets: v })} max={6} />
      </Block>

      <Block title="Depoimentos" show={c.testimonials.show} onShow={(v) => up("testimonials", { show: v })}>
        <TextIn label="Título" value={c.testimonials.title} onChange={(v) => up("testimonials", { title: v })} />
        <p className="text-xs text-slate-500">Use apenas depoimentos reais, com autorização dos clientes.</p>
        <ObjList
          values={c.testimonials.items}
          onChange={(v) => up("testimonials", { items: v })}
          max={9}
          empty={{ name: "", place: "", text: "" }}
          addLabel="+ Depoimento"
          fields={[{ key: "name", label: "Nome" }, { key: "place", label: "Bairro / cidade" }, { key: "text", label: "Depoimento", area: true }]}
        />
      </Block>

      <Block title="Perguntas frequentes" show={c.faq.show} onShow={(v) => up("faq", { show: v })}>
        <TextIn label="Título" value={c.faq.title} onChange={(v) => up("faq", { title: v })} />
        <ObjList values={c.faq.items} onChange={(v) => up("faq", { items: v })} max={12} empty={{ q: "", a: "" }} addLabel="+ Pergunta" fields={[{ key: "q", label: "Pergunta" }, { key: "a", label: "Resposta", area: true }]} />
      </Block>

      <Block title="Formulário de orçamento" show={c.quote.show} onShow={(v) => up("quote", { show: v })}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Título" value={c.quote.title} onChange={(v) => up("quote", { title: v })} />
          <TextIn label="Texto do botão" value={c.quote.buttonText} onChange={(v) => up("quote", { buttonText: v })} />
        </div>
        <TextIn label="Subtítulo" value={c.quote.subtitle} onChange={(v) => up("quote", { subtitle: v })} />
        <TextIn label="Mensagem após o envio" area value={c.quote.successMessage} onChange={(v) => up("quote", { successMessage: v })} />
      </Block>

      <Block title="Contato e redes">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextIn label="Telefone" value={c.contact.phone} onChange={(v) => up("contact", { phone: applyMask("phone", v) })} />
          <TextIn label="WhatsApp (com DDD)" value={c.contact.whatsapp} onChange={(v) => up("contact", { whatsapp: applyMask("phone", v) })} hint="Ex.: 11 99999-9999" />
          <TextIn label="E-mail" value={c.contact.email} onChange={(v) => up("contact", { email: v })} />
          <TextIn label="Horário de atendimento" value={c.contact.hours} onChange={(v) => up("contact", { hours: v })} />
          <TextIn label="Endereço" value={c.contact.address} onChange={(v) => up("contact", { address: v })} />
          <TextIn label="Cidade / região atendida" value={c.contact.city} onChange={(v) => up("contact", { city: v })} />
          <TextIn label="Instagram (link)" value={c.contact.instagram} onChange={(v) => up("contact", { instagram: v })} hint="https://instagram.com/..." />
          <TextIn label="Facebook (link)" value={c.contact.facebook} onChange={(v) => up("contact", { facebook: v })} />
        </div>
        <Toggle label="Mostrar botão flutuante do WhatsApp" checked={c.contact.showWhatsappButton} onChange={(v) => up("contact", { showWhatsappButton: v })} />
      </Block>

      <Block title="Rodapé e Google">
        <TextIn label="Texto do rodapé" value={c.footer.text} onChange={(v) => up("footer", { text: v })} />
        <Toggle label="Mostrar link de acesso da equipe no rodapé" checked={c.footer.showStaffLink} onChange={(v) => up("footer", { showStaffLink: v })} />
        <TextIn label="Texto do link" value={c.footer.staffLinkText} onChange={(v) => up("footer", { staffLinkText: v })} max={40} hint='Ex.: "Área da equipe", "Acesso restrito", "Funcionários"' />
        <TextIn label="Título da página no Google" value={c.seo.title} onChange={(v) => up("seo", { title: v })} max={80} />
        <TextIn label="Descrição no Google" area value={c.seo.description} onChange={(v) => up("seo", { description: v })} max={200} />
      </Block>

      <SaveBar pending={pending} msg={msg} onSave={() => save(c)} label="Salvar textos do site" />
    </div>
  );
}
