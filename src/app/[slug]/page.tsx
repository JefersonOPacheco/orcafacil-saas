import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicSite } from "@/server/public-site";
import { themeCssVars } from "@/lib/site-schema";
import { formatMoney, unitShort } from "@/lib/calc";
import { QuoteForm } from "@/components/quote-form";
import { SiteMobileNav } from "@/components/site-mobile-nav";
import { SiteCalculator } from "@/components/site-calculator";
import { SitePortfolio } from "@/components/site-portfolio";
import { formatPhone } from "@/lib/br";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  if (!site || !site.company.siteEnabled) return { title: "Página não encontrada" };
  const { content } = site.settings;
  const title = content.seo.title || site.company.name;
  const description = content.seo.description || content.hero.subtitle;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: site.settings.heroAssetId ? [`/api/assets/${site.settings.heroAssetId}`] : undefined },
    icons: site.settings.faviconAssetId ? { icon: `/api/assets/${site.settings.faviconAssetId}` } : undefined,
  };
}

const waLink = (raw: string, text?: string) => {
  const d = raw.replace(/\D/g, "");
  if (d.length < 10) return "";
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};

/* Ícones simples (traço), na cor da marca. */
const ICONS = {
  money: "M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.6 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  team: "M16 20v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 18.5V20M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 20v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 4.2a3.5 3.5 0 010 6.6",
  ruler: "M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M9.5 13h5M9.5 17h5",
  pen: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z",
  check: "M5 12.5l4.5 4.5L19 7",
};
const BENEFIT_ICONS: (keyof typeof ICONS)[] = ["money", "calendar", "sparkle", "shield", "team", "ruler"];

function Icon({ name, className = "h-6 w-6" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

const WA_PATH =
  "M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8h0a9.8 9.8 0 01-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1112 21.8zm8.4-18.2A11.8 11.8 0 002.1 17.8L.4 24l6.3-1.7a11.8 11.8 0 005.6 1.4h0A11.8 11.8 0 0020.4 3.6z";
function WaIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d={WA_PATH} />
    </svg>
  );
}

export default async function CompanySite({ params }: Props) {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  // Empresa que contratou só o sistema não tem site público.
  if (!site || !site.company.siteEnabled) notFound();
  const { company, settings, services, portfolio } = site;
  const { content: c, theme } = settings;
  const wa = waLink(c.contact.whatsapp, `Olá! Vi o site da ${company.name} e gostaria de um orçamento.`);
  const logo = settings.logoAssetId ? `/api/assets/${settings.logoAssetId}` : null;
  const hasServices = c.services.show && services.length > 0;
  const showCalc = c.calculator.show && c.services.showPrices && services.length > 0 && c.quote.show;
  const stats = c.stats.show ? c.stats.items.filter((s) => s.value.trim() && s.label.trim()) : [];
  const benefits = c.benefits.show ? c.benefits.items.filter((b) => b.title.trim()) : [];
  const nav = [
    hasServices && ["#servicos", "Serviços"],
    c.steps.show && c.steps.items.length > 0 && ["#como-funciona", "Como funciona"],
    c.portfolio.show && portfolio.length > 0 && ["#trabalhos", "Trabalhos"],
    c.about.show && ["#sobre", "Sobre"],
    c.faq.show && c.faq.items.length > 0 && ["#duvidas", "Dúvidas"],
    ["#contato", "Contato"],
  ].filter(Boolean) as [string, string][];
  const heroImg = settings.heroAssetId ? `/api/assets/${settings.heroAssetId}` : null;

  // Dados estruturados para o Google (empresa local, serviços e contato).
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: company.name,
    description: c.seo.description || c.hero.subtitle,
    url: base ? `${base}/${company.slug}` : undefined,
    telephone: c.contact.phone || c.contact.whatsapp || undefined,
    email: c.contact.email || undefined,
    address: c.contact.address ? { "@type": "PostalAddress", streetAddress: c.contact.address, addressLocality: c.contact.city || undefined, addressCountry: "BR" } : undefined,
    areaServed: c.contact.city || undefined,
    image: logo && base ? `${base}${logo}` : undefined,
    sameAs: [c.contact.instagram, c.contact.facebook].filter(Boolean),
    makesOffer: services.map((s) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name: s.name, description: s.description || undefined },
      ...(c.services.showPrices ? { priceSpecification: { "@type": "UnitPriceSpecification", price: (s.priceCents / 100).toFixed(2), priceCurrency: "BRL", unitText: unitShort(s.unit) } } : {}),
    })),
  }).replace(/</g, "\\u003c");

  return (
    <div style={themeCssVars(theme) as React.CSSProperties} className="scroll-smooth bg-white font-site text-slate-800 antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      {/* ------------------------------- topo fixo ------------------------------- */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#topo" className="flex min-w-0 items-center gap-2" aria-label={`${company.name} — início`}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={company.name} className="h-10 max-w-[170px] object-contain" />
            ) : (
              <span className="truncate font-heading text-xl font-bold text-slate-900">{company.name}</span>
            )}
          </a>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 lg:flex" aria-label="Seções">
            {nav.map(([href, label]) => (
              <a key={href} href={href} className="transition hover:text-brand">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-[#128C7E] md:inline-flex">
                <WaIcon className="h-4 w-4 text-[#25D366]" />
                {formatPhone(c.contact.whatsapp)}
              </a>
            )}
            {c.quote.show && (
              <a href="#orcamento" className="site-btn hidden shrink-0 bg-brand px-4 py-2 text-sm font-semibold text-brand-contrast shadow-sm transition hover:bg-brand-dark sm:inline-block">
                {c.hero.ctaPrimary || "Pedir orçamento"}
              </a>
            )}
            <SiteMobileNav links={nav} />
          </div>
        </div>
      </header>

      {/* --------------------------------- hero --------------------------------- */}
      <section id="topo" className="relative isolate overflow-hidden bg-brand text-brand-contrast">
        {heroImg ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImg} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(100deg, rgb(var(--site-dark) / ${Math.min(0.95, theme.heroOverlay / 100 + 0.2)}) 0%, rgb(var(--site-dark) / ${theme.heroOverlay / 100}) 55%, rgb(var(--site-dark) / ${Math.max(0.15, theme.heroOverlay / 100 - 0.25)}) 100%)` }} />
          </>
        ) : (
          <>
            <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand via-brand to-brand-dark" />
            <div className="absolute inset-0 -z-10 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
            <div className="absolute -right-24 -top-24 -z-10 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-32 left-1/3 -z-10 h-80 w-80 rounded-full bg-accent/30 blur-3xl" />
          </>
        )}
        <div className={`mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:gap-14 ${showCalc ? "lg:grid-cols-[1fr_400px] lg:pb-28" : "lg:pb-28"} ${heroImg ? "text-white" : ""}`}>
          <div className="site-fade-up max-w-2xl">
            {c.hero.badge && (
              <span className="site-btn inline-flex items-center gap-2 bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-accent-contrast shadow-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                {c.hero.badge}
              </span>
            )}
            <h1 className="mt-5 font-heading text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">{c.hero.title}</h1>
            {c.hero.subtitle && <p className="mt-5 max-w-xl text-lg leading-relaxed opacity-90 sm:text-xl">{c.hero.subtitle}</p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {c.quote.show && (
                <a href="#orcamento" className="site-btn bg-white px-7 py-4 text-center font-bold text-brand shadow-xl shadow-black/10 transition hover:-translate-y-0.5">
                  {c.hero.ctaPrimary} →
                </a>
              )}
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="site-btn inline-flex items-center justify-center gap-2 bg-[#25D366] px-7 py-4 font-bold text-white shadow-xl shadow-black/10 transition hover:-translate-y-0.5">
                  <WaIcon /> Chamar no WhatsApp
                </a>
              ) : (
                c.hero.ctaSecondary &&
                hasServices && (
                  <a href="#servicos" className="site-btn border-2 border-current px-7 py-3.5 text-center font-semibold opacity-90 hover:opacity-100">
                    {c.hero.ctaSecondary}
                  </a>
                )
              )}
            </div>
            {c.hero.highlights.filter(Boolean).length > 0 && (
              <ul className="mt-8 grid gap-x-6 gap-y-2.5 text-sm font-medium sm:flex sm:flex-wrap">
                {c.hero.highlights.filter(Boolean).map((h) => (
                  <li key={h} className="flex items-center gap-2 opacity-95">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast">
                      <Icon name="check" className="h-3 w-3" />
                    </span>
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {showCalc ? (
            <div id="simulador" className="site-fade-up [animation-delay:120ms]">
              <SiteCalculator
                services={services.map((s) => ({ id: s.id, name: s.name, unit: s.unit, priceCents: s.priceCents }))}
                title={c.calculator.title}
                note={c.calculator.note}
                pricePrefix={c.services.pricePrefix}
                cta={c.hero.ctaPrimary || "Quero meu orçamento"}
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* ------------------------------- números ------------------------------- */}
      {stats.length > 0 && (
        <section aria-label="Nossos números" className="relative z-10 -mt-12 px-4 sm:px-6">
          <div className={`site-rounded mx-auto grid max-w-5xl divide-slate-100 bg-white shadow-xl ring-1 ring-black/5 md:divide-x ${["", "grid-cols-1", "grid-cols-2", "grid-cols-1 sm:grid-cols-3", "grid-cols-2 md:grid-cols-4"][stats.length]}`}>
            {stats.map((s, i) => (
              <div key={i} className="px-4 py-6 text-center">
                <div className="font-heading text-3xl font-extrabold text-brand sm:text-4xl">{s.value}</div>
                <div className="mt-1 text-sm text-slate-500">{s.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------- serviços ------------------------------- */}
      {hasServices && (
        <section id="servicos" className="scroll-mt-16 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Serviços" title={c.services.title} subtitle={c.services.subtitle} />
            <div className={`mt-12 grid gap-6 md:grid-cols-2 ${services.length >= 3 ? "lg:grid-cols-3" : ""}`}>
              {services.map((s) => (
                <article key={s.id} className="site-reveal site-rounded group flex flex-col overflow-hidden border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl">
                  {s.imageAssetId ? (
                    <div className="relative overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/assets/${s.imageAssetId}`} alt={s.name} className="aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                    </div>
                  ) : (
                    <div className="h-1.5 bg-gradient-to-r from-brand to-accent" />
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="font-heading text-xl font-bold text-slate-900">{s.name}</h3>
                    {c.services.showPrices && (
                      <div className="mt-3 flex items-baseline gap-1.5">
                        {c.services.pricePrefix && <span className="text-sm text-slate-500">{c.services.pricePrefix}</span>}
                        <span className="font-heading text-3xl font-extrabold text-brand">{formatMoney(s.priceCents).replace(",00", "")}</span>
                        <span className="text-sm text-slate-500">/{unitShort(s.unit)}</span>
                      </div>
                    )}
                    {s.description && <p className="mt-3 leading-relaxed text-slate-600">{s.description}</p>}
                    {s.features.length > 0 && (
                      <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                        {s.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5">
                            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">
                              <Icon name="check" className="h-3 w-3" />
                            </span>
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    {c.quote.show && (
                      <div className="mt-auto pt-6">
                        <a href={showCalc ? "#simulador" : "#orcamento"} className="site-btn block border-2 border-brand px-4 py-2.5 text-center text-sm font-bold text-brand transition group-hover:bg-brand group-hover:text-brand-contrast">
                          {showCalc ? "Simular o valor" : "Pedir orçamento"}
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {c.services.showPrices && c.services.priceNote && <p className="mt-8 text-center text-sm text-slate-500">{c.services.priceNote}</p>}
          </div>
        </section>
      )}

      {/* ----------------------------- diferenciais ----------------------------- */}
      {benefits.length > 0 && (
        <section className="bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Diferenciais" title={c.benefits.title} subtitle={c.benefits.subtitle} />
            <div className={`mt-12 grid gap-5 sm:grid-cols-2 ${benefits.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
              {benefits.map((b, i) => (
                <div key={i} className="site-reveal site-rounded bg-white p-6 shadow-sm ring-1 ring-slate-200/70 transition hover:shadow-md">
                  <span className="site-rounded grid h-12 w-12 place-items-center bg-brand text-brand-contrast shadow-md shadow-brand/20">
                    <Icon name={BENEFIT_ICONS[i % BENEFIT_ICONS.length]} />
                  </span>
                  <h3 className="mt-5 font-heading text-lg font-bold text-slate-900">{b.title}</h3>
                  {b.text && <p className="mt-2 text-sm leading-relaxed text-slate-600">{b.text}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------- como funciona ---------------------------- */}
      {c.steps.show && c.steps.items.length > 0 && (
        <section id="como-funciona" className="scroll-mt-16 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Passo a passo" title={c.steps.title} />
            <ol className={`relative mt-14 grid gap-10 md:gap-6 ${c.steps.items.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
              <span aria-hidden className="absolute left-[12%] right-[12%] top-7 hidden h-0.5 bg-gradient-to-r from-brand/10 via-brand/40 to-brand/10 md:block" />
              {c.steps.items.map((s, i) => (
                <li key={i} className="site-reveal relative text-center">
                  <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand font-heading text-xl font-extrabold text-brand-contrast shadow-lg shadow-brand/30 ring-8 ring-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-5 font-heading text-lg font-bold text-slate-900">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs leading-relaxed text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ------------------------- tudo pelo celular ------------------------- */}
      {c.digital.show && (
        <section className="overflow-hidden py-20 text-white sm:py-24" style={{ background: "rgb(var(--site-dark))" }}>
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Transparência</span>
              <h2 className="mt-3 font-heading text-3xl font-extrabold leading-tight sm:text-4xl">{c.digital.title}</h2>
              {c.digital.subtitle && <p className="mt-4 text-lg text-white/70">{c.digital.subtitle}</p>}
              <ul className="mt-8 space-y-6">
                {(
                  [
                    ["doc", "Proposta detalhada no seu celular", "Serviço, materiais, prazo e condições em um link. Nada de PDF perdido no WhatsApp."],
                    ["pen", "Aprovação com assinatura digital", "Aprove com o dedo, de onde estiver. Você recebe uma cópia assinada por e-mail."],
                    ["camera", "Acompanhe a obra com fotos", "Um link só seu mostra cada etapa concluída e as fotos do andamento."],
                  ] as const
                ).map(([icon, title, text]) => (
                  <li key={title} className="flex gap-4">
                    <span className="site-rounded grid h-11 w-11 shrink-0 place-items-center bg-white/10 text-accent">
                      <Icon name={icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="font-semibold">{title}</div>
                      <p className="mt-1 text-sm leading-relaxed text-white/65">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <PhoneMock companyName={company.name} />
          </div>
        </section>
      )}

      {/* ------------------------------ trabalhos ------------------------------ */}
      {c.portfolio.show && portfolio.length > 0 && (
        <section id="trabalhos" className="scroll-mt-16 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Portfólio" title={c.portfolio.title} subtitle={c.portfolio.subtitle} />
            <div className="mt-10">
              <SitePortfolio items={portfolio.map((p) => ({ id: p.id, assetId: p.assetId, title: p.title, description: p.description, category: p.category }))} />
            </div>
          </div>
        </section>
      )}

      {/* -------------------------------- sobre -------------------------------- */}
      {c.about.show && (
        <section id="sobre" className="scroll-mt-16 bg-slate-50 py-20 sm:py-24">
          <div className={`mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 ${settings.aboutAssetId ? "lg:grid-cols-2" : ""}`}>
            {settings.aboutAssetId && (
              <div className="relative">
                <div className="site-rounded absolute -bottom-4 -left-4 h-full w-full bg-brand/15" aria-hidden />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/assets/${settings.aboutAssetId}`} alt={`Equipe ${company.name}`} loading="lazy" className="site-rounded relative w-full object-cover shadow-xl" />
              </div>
            )}
            <div className={settings.aboutAssetId ? "" : "mx-auto max-w-3xl text-center"}>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Sobre nós</span>
              <h2 className="mt-3 font-heading text-3xl font-extrabold text-slate-900 sm:text-4xl">{c.about.title}</h2>
              <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-slate-600">{c.about.text}</p>
              {c.about.bullets.filter(Boolean).length > 0 && (
                <ul className={`mt-7 grid gap-3 sm:grid-cols-2 ${settings.aboutAssetId ? "" : "text-left"}`}>
                  {c.about.bullets.filter(Boolean).map((b) => (
                    <li key={b} className="site-rounded flex items-center gap-3 bg-white px-4 py-3 font-medium shadow-sm ring-1 ring-slate-200/70">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-brand-contrast">
                        <Icon name="check" className="h-3.5 w-3.5" />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
              )}
              {c.contact.city && <p className="mt-6 text-sm text-slate-500">📍 Atendemos {c.contact.city}</p>}
            </div>
          </div>
        </section>
      )}

      {/* ----------------------------- depoimentos ----------------------------- */}
      {c.testimonials.show && c.testimonials.items.length > 0 && (
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Depoimentos" title={c.testimonials.title} />
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {c.testimonials.items.map((t, i) => (
                <figure key={i} className="site-reveal site-rounded flex flex-col bg-white p-7 shadow-sm ring-1 ring-slate-200/70">
                  <div className="text-lg tracking-widest text-accent" aria-label="5 estrelas">
                    ★★★★★
                  </div>
                  <blockquote className="mt-4 flex-1 leading-relaxed text-slate-700">“{t.text}”</blockquote>
                  <figcaption className="mt-6 flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-brand/10 font-heading font-bold text-brand">{t.name.charAt(0)}</span>
                    <span className="text-sm">
                      <span className="block font-semibold text-slate-900">{t.name}</span>
                      {t.place && <span className="text-slate-500">{t.place}</span>}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* -------------------------------- dúvidas -------------------------------- */}
      {c.faq.show && c.faq.items.length > 0 && (
        <section id="duvidas" className={`scroll-mt-16 py-20 sm:py-24 ${c.testimonials.show && c.testimonials.items.length ? "bg-slate-50" : ""}`}>
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionTitle eyebrow="Dúvidas" title={c.faq.title} />
            <div className="mt-10 space-y-3">
              {c.faq.items.map((f, i) => (
                <details key={i} className="site-rounded group bg-white px-5 py-4 shadow-sm ring-1 ring-slate-200/70 open:ring-brand/30">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                    {f.q}
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand/10 text-brand transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------ orçamento ------------------------------ */}
      {c.quote.show && (
        <section id="orcamento" className="relative isolate scroll-mt-16 overflow-hidden bg-brand py-20 text-brand-contrast sm:py-24">
          <div className="absolute inset-0 -z-10 opacity-[0.1]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.25fr] lg:items-start">
            <div className="lg:sticky lg:top-24">
              <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-80">Orçamento sem compromisso</span>
              <h2 className="mt-3 font-heading text-3xl font-extrabold leading-tight sm:text-4xl">{c.quote.title}</h2>
              {c.quote.subtitle && <p className="mt-4 text-lg opacity-90">{c.quote.subtitle}</p>}
              <ul className="mt-8 space-y-3 text-sm font-medium">
                {["Resposta rápida, com proposta detalhada", "Sem compromisso: você só fecha se gostar", "Seus dados ficam só com a gente"].map((t) => (
                  <li key={t} className="flex items-center gap-3">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-white/15">
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="site-btn mt-8 inline-flex items-center gap-2 bg-[#25D366] px-6 py-3.5 font-bold text-white shadow-lg">
                  <WaIcon /> Prefere o WhatsApp? Chame agora
                </a>
              )}
            </div>
            <div className="site-rounded bg-white p-6 text-slate-800 shadow-2xl sm:p-8">
              <QuoteForm
                slug={company.slug}
                services={services.map((s) => ({ id: s.id, name: s.name, unit: s.unit }))}
                buttonText={c.quote.buttonText}
                successMessage={c.quote.successMessage}
                whatsapp={wa}
              />
            </div>
          </div>
        </section>
      )}

      {/* -------------------------------- rodapé -------------------------------- */}
      <footer id="contato" className="scroll-mt-16 pb-20 text-slate-300 md:pb-0" style={{ background: "rgb(var(--site-dark))" }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
          <div>
            {logo ? (
              <span className="site-rounded inline-block bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo} alt={company.name} className="h-9 max-w-[160px] object-contain" />
              </span>
            ) : (
              <div className="font-heading text-xl font-bold text-white">{company.name}</div>
            )}
            {c.footer.text && <p className="mt-4 text-sm leading-relaxed">{c.footer.text}</p>}
            {c.contact.city && <p className="mt-3 text-sm">Atendemos: {c.contact.city}</p>}
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-white">Fale com a gente</div>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white">
                <WaIcon className="h-4 w-4 text-[#25D366]" /> {formatPhone(c.contact.whatsapp)}
              </a>
            )}
            {c.contact.phone && (
              <a href={`tel:${c.contact.phone.replace(/[^\d+]/g, "")}`} className="block hover:text-white">
                ☎ {formatPhone(c.contact.phone)}
              </a>
            )}
            {c.contact.email && (
              <a href={`mailto:${c.contact.email}`} className="block hover:text-white">
                ✉ {c.contact.email}
              </a>
            )}
            {c.contact.address && <div>📍 {c.contact.address}</div>}
            {c.contact.hours && <div>🕑 {c.contact.hours}</div>}
          </div>
          <div className="space-y-2.5 text-sm">
            {nav.length > 1 && <div className="font-semibold text-white">Navegue</div>}
            {nav
              .filter(([h]) => h !== "#contato")
              .map(([href, label]) => (
                <a key={href} href={href} className="block hover:text-white">
                  {label}
                </a>
              ))}
            {(c.contact.instagram || c.contact.facebook) && (
              <div className="flex gap-3 pt-2">
                {c.contact.instagram && (
                  <a href={c.contact.instagram} target="_blank" rel="noopener noreferrer" className="site-btn border border-white/20 px-3 py-1.5 hover:bg-white/10 hover:text-white">
                    Instagram
                  </a>
                )}
                {c.contact.facebook && (
                  <a href={c.contact.facebook} target="_blank" rel="noopener noreferrer" className="site-btn border border-white/20 px-3 py-1.5 hover:bg-white/10 hover:text-white">
                    Facebook
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-5 text-xs text-slate-400 sm:px-6">
          <span>
            © {new Date().getFullYear()} {company.name}
          </span>
          {c.footer.showStaffLink && (
            <a href={`/login?empresa=${company.slug}`} rel="nofollow" className="inline-flex items-center gap-1.5 hover:text-white">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 018 0v4" />
              </svg>
              {c.footer.staffLinkText || "Área da equipe"}
            </a>
          )}
        </div>
      </footer>

      {/* Celular: barra fixa com os dois caminhos de contato. Computador: botão flutuante do WhatsApp. */}
      {(c.quote.show || wa) && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-slate-200 bg-white/95 p-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
          {c.quote.show && (
            <a href={showCalc ? "#simulador" : "#orcamento"} className="site-btn flex-1 bg-brand py-3 text-center text-sm font-bold text-brand-contrast">
              {showCalc ? "Simular valor" : "Pedir orçamento"}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="site-btn flex flex-1 items-center justify-center gap-2 bg-[#25D366] py-3 text-sm font-bold text-white">
              <WaIcon className="h-4 w-4" /> WhatsApp
            </a>
          )}
        </div>
      )}
      {c.contact.showWhatsappButton && wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-6 right-6 z-40 hidden h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-110 md:grid"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366] opacity-30" aria-hidden />
          <WaIcon className="relative h-7 w-7" />
        </a>
      )}
    </div>
  );
}

function SectionTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{eyebrow}</span>}
      <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-lg leading-relaxed text-slate-600">{subtitle}</p>}
    </div>
  );
}

/** Celular desenhado com a cor da empresa, mostrando o acompanhamento da obra. */
function PhoneMock({ companyName }: { companyName: string }) {
  const stages: [string, "done" | "now" | "next"][] = [
    ["Medição", "done"],
    ["Estrutura", "done"],
    ["Fechamento", "now"],
    ["Acabamento", "next"],
  ];
  return (
    <div className="relative mx-auto w-full max-w-[300px]" aria-hidden>
      <div className="absolute -inset-10 rounded-full bg-brand/30 blur-3xl" />
      <div className="relative rounded-[2.6rem] border-[10px] border-slate-800 bg-slate-800 shadow-2xl">
        <div className="absolute left-1/2 top-0 z-10 h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-slate-800" />
        <div className="overflow-hidden rounded-[2rem] bg-slate-50 text-slate-800">
          <div className="bg-brand px-4 pb-4 pt-8 text-brand-contrast">
            <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{companyName}</div>
            <div className="mt-1 text-sm font-bold">Acompanhe a sua obra</div>
            <div className="mt-3 flex items-center justify-between text-[11px]">
              <span>Andamento</span>
              <span className="text-base font-extrabold">60%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full w-[60%] rounded-full bg-white" />
            </div>
          </div>
          <div className="space-y-3 px-4 py-4">
            {stages.map(([name, st]) => (
              <div key={name} className="flex items-center gap-3">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    st === "done" ? "bg-emerald-500 text-white" : st === "now" ? "bg-brand text-brand-contrast ring-4 ring-brand/20" : "border-2 border-slate-300 text-slate-400"
                  }`}
                >
                  {st === "done" ? "✓" : ""}
                </span>
                <div className="flex-1">
                  <div className={`text-xs font-semibold ${st === "next" ? "text-slate-400" : ""}`}>{name}</div>
                  {st === "now" && <div className="text-[10px] font-medium text-brand">Em andamento</div>}
                </div>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`aspect-square rounded-md ${["bg-slate-300", "bg-slate-400/70", "bg-slate-300/80"][i]}`}>
                  <div className="flex h-full items-end p-1">
                    <div className="h-1 w-1/2 rounded bg-white/70" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
