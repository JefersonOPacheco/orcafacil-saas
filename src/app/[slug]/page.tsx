import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicSite } from "@/server/public-site";
import { themeCssVars } from "@/lib/site-schema";
import { formatMoney, unitShort } from "@/lib/calc";
import { QuoteForm } from "@/components/quote-form";
import { SiteMobileNav } from "@/components/site-mobile-nav";
import { formatPhone } from "@/lib/br";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  if (!site) return { title: "Página não encontrada" };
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

export default async function CompanySite({ params }: Props) {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  if (!site) notFound();
  const { company, settings, services, portfolio } = site;
  const { content: c, theme } = settings;
  const wa = waLink(c.contact.whatsapp, `Olá! Vi o site da ${company.name} e gostaria de um orçamento.`);
  const logo = settings.logoAssetId ? `/api/assets/${settings.logoAssetId}` : null;
  const nav = [
    c.services.show && services.length > 0 && ["#servicos", "Serviços"],
    c.portfolio.show && portfolio.length > 0 && ["#portfolio", "Trabalhos"],
    c.about.show && ["#sobre", "Sobre"],
    c.faq.show && c.faq.items.length > 0 && ["#duvidas", "Dúvidas"],
    ["#contato", "Contato"],
  ].filter(Boolean) as [string, string][];
  const categories = [...new Set(portfolio.map((p) => p.category).filter(Boolean))];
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
    <div style={themeCssVars(theme) as React.CSSProperties} className="scroll-smooth bg-white font-site text-slate-800">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#topo" className="flex min-w-0 items-center gap-2">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={company.name} className="h-10 max-w-[180px] object-contain" />
            ) : (
              <span className="truncate font-heading text-xl font-bold text-slate-900">{company.name}</span>
            )}
          </a>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            {nav.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-brand">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            {c.quote.show && (
              <a href="#orcamento" className="site-btn shrink-0 bg-brand px-3 py-2 text-sm font-semibold text-brand-contrast hover:bg-brand-dark sm:px-4">
                <span className="sm:hidden">Orçamento</span>
                <span className="hidden sm:inline">{c.hero.ctaPrimary || "Orçamento"}</span>
              </a>
            )}
            <SiteMobileNav links={nav} />
          </div>
        </div>
      </header>

      <section id="topo" className="relative overflow-hidden bg-brand text-brand-contrast">
        {settings.heroAssetId && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/assets/${settings.heroAssetId}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0" style={{ background: `rgb(var(--site-dark) / ${theme.heroOverlay / 100})` }} />
          </>
        )}
        {!settings.heroAssetId && <div className="absolute inset-0 bg-gradient-to-br from-brand via-brand to-brand-dark" />}
        <div className={`relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_380px] ${settings.heroAssetId ? "text-white" : ""}`}>
          <div className="max-w-2xl">
            {c.hero.badge && <span className="site-btn inline-block bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent-contrast">{c.hero.badge}</span>}
            <h1 className="mt-5 font-heading text-4xl font-bold leading-tight sm:text-5xl">{c.hero.title}</h1>
            {c.hero.subtitle && <p className="mt-5 text-lg opacity-90">{c.hero.subtitle}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              {c.quote.show && (
                <a href="#orcamento" className="site-btn bg-white px-6 py-3.5 font-semibold text-brand shadow-lg transition hover:-translate-y-0.5">
                  {c.hero.ctaPrimary}
                </a>
              )}
              {c.hero.ctaSecondary && c.services.show && services.length > 0 && (
                <a href="#servicos" className="site-btn border-2 border-current px-6 py-3 font-semibold opacity-90 hover:opacity-100">
                  {c.hero.ctaSecondary}
                </a>
              )}
            </div>
            {c.hero.highlights.filter(Boolean).length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium opacity-90">
                {c.hero.highlights.filter(Boolean).map((h) => (
                  <li key={h} className="flex items-center gap-2">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-xs text-accent-contrast">✓</span>
                    {h}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!settings.heroAssetId && c.services.show && services.length > 0 && (
            <div className="site-rounded hidden bg-white p-6 text-slate-800 shadow-2xl lg:block">
              <div className="text-xs font-semibold uppercase tracking-wide text-brand">Nossos serviços</div>
              <ul className="mt-4 divide-y divide-slate-100">
                {services.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="font-medium">{s.name}</span>
                    {c.services.showPrices && (
                      <span className="whitespace-nowrap text-sm font-semibold text-brand">
                        {formatMoney(s.priceCents).replace(",00", "")}
                        <span className="font-normal text-slate-500">/{unitShort(s.unit)}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {c.quote.show && (
                <a href="#orcamento" className="site-btn mt-4 block bg-brand px-4 py-3 text-center font-semibold text-brand-contrast hover:bg-brand-dark">
                  {c.hero.ctaPrimary || "Pedir orçamento"}
                </a>
              )}
              {c.contact.whatsapp && <p className="mt-3 text-center text-xs text-slate-500">ou chame no WhatsApp {formatPhone(c.contact.whatsapp)}</p>}
            </div>
          )}
        </div>
      </section>

      {c.services.show && services.length > 0 && (
        <section id="servicos" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle title={c.services.title} subtitle={c.services.subtitle} />
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((s) => (
                <article key={s.id} className="site-rounded flex flex-col overflow-hidden border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                  {s.imageAssetId && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/assets/${s.imageAssetId}`} alt={s.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="font-heading text-xl font-bold text-slate-900">{s.name}</h3>
                    {c.services.showPrices && (
                      <div className="mt-2 text-brand">
                        {c.services.pricePrefix && <span className="text-sm text-slate-500">{c.services.pricePrefix} </span>}
                        <span className="text-2xl font-bold">{formatMoney(s.priceCents).replace(",00", "")}</span>
                        <span className="text-sm text-slate-500">/{unitShort(s.unit)}</span>
                      </div>
                    )}
                    {s.description && <p className="mt-3 text-slate-600">{s.description}</p>}
                    {s.features.length > 0 && (
                      <ul className="mt-4 space-y-2 text-sm text-slate-700">
                        {s.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <span className="mt-0.5 text-brand">✓</span>
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    {c.quote.show && (
                      <div className="mt-auto pt-6">
                        <a href="#orcamento" className="site-btn block border-2 border-brand px-4 py-2.5 text-center text-sm font-semibold text-brand transition hover:bg-brand hover:text-brand-contrast">
                          Pedir orçamento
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

      {c.steps.show && c.steps.items.length > 0 && (
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle title={c.steps.title} />
            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {c.steps.items.map((s, i) => (
                <li key={i} className="text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand/10 font-heading text-xl font-bold text-brand">{i + 1}</span>
                  <h3 className="mt-4 font-heading text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {c.portfolio.show && portfolio.length > 0 && (
        <section id="portfolio" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle title={c.portfolio.title} subtitle={c.portfolio.subtitle} />
            {categories.length > 1 && (
              <p className="mt-4 text-center text-sm text-slate-500">{categories.join(" · ")}</p>
            )}
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {portfolio.map((p) => (
                <figure key={p.id} className="site-rounded group relative overflow-hidden bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/assets/${p.assetId}`} alt={p.title} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 text-white">
                    {p.category && <span className="text-xs font-semibold uppercase tracking-wide text-accent">{p.category}</span>}
                    <div className="font-semibold">{p.title}</div>
                    {p.description && <div className="text-sm opacity-80">{p.description}</div>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {c.about.show && (
        <section id="sobre" className="py-20">
          <div className={`mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 ${settings.aboutAssetId ? "md:grid-cols-2" : ""}`}>
            {settings.aboutAssetId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/assets/${settings.aboutAssetId}`} alt="" loading="lazy" className="site-rounded w-full object-cover shadow-lg" />
            )}
            <div className={settings.aboutAssetId ? "" : "mx-auto max-w-3xl text-center"}>
              <h2 className="font-heading text-3xl font-bold text-slate-900">{c.about.title}</h2>
              <p className="mt-5 whitespace-pre-line text-lg text-slate-600">{c.about.text}</p>
              {c.about.bullets.filter(Boolean).length > 0 && (
                <ul className={`mt-6 grid gap-3 sm:grid-cols-2 ${settings.aboutAssetId ? "" : "text-left"}`}>
                  {c.about.bullets.filter(Boolean).map((b) => (
                    <li key={b} className="flex items-center gap-2 font-medium">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs text-brand-contrast">✓</span>
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {c.testimonials.show && c.testimonials.items.length > 0 && (
        <section className="bg-brand py-20 text-brand-contrast">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center font-heading text-3xl font-bold">{c.testimonials.title}</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {c.testimonials.items.map((t, i) => (
                <blockquote key={i} className="site-rounded bg-white/10 p-6 backdrop-blur">
                  <p className="text-lg leading-relaxed">“{t.text}”</p>
                  <footer className="mt-4 text-sm font-semibold">
                    {t.name}
                    {t.place && <span className="font-normal opacity-75"> · {t.place}</span>}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {c.faq.show && c.faq.items.length > 0 && (
        <section id="duvidas" className="py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionTitle title={c.faq.title} />
            <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
              {c.faq.items.map((f, i) => (
                <details key={i} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                    {f.q}
                    <span className="text-brand transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 whitespace-pre-line text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {c.quote.show && (
        <section id="orcamento" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <SectionTitle title={c.quote.title} subtitle={c.quote.subtitle} />
            <div className="site-rounded mt-10 border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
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

      <footer id="contato" className="text-slate-300" style={{ background: "rgb(var(--site-dark))" }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
          <div>
            <div className="font-heading text-xl font-bold text-white">{company.name}</div>
            {c.footer.text && <p className="mt-3 text-sm">{c.footer.text}</p>}
            {c.contact.city && <p className="mt-3 text-sm">Atendemos: {c.contact.city}</p>}
          </div>
          <div className="space-y-2 text-sm">
            <div className="font-semibold text-white">Contato</div>
            {c.contact.phone && <div>{formatPhone(c.contact.phone)}</div>}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="block hover:text-white">
                WhatsApp: {formatPhone(c.contact.whatsapp)}
              </a>
            )}
            {c.contact.email && (
              <a href={`mailto:${c.contact.email}`} className="block hover:text-white">
                {c.contact.email}
              </a>
            )}
            {c.contact.address && <div>{c.contact.address}</div>}
            {c.contact.hours && <div>{c.contact.hours}</div>}
          </div>
          <div className="space-y-2 text-sm">
            {(c.contact.instagram || c.contact.facebook) && <div className="font-semibold text-white">Redes sociais</div>}
            {c.contact.instagram && (
              <a href={c.contact.instagram} target="_blank" rel="noopener noreferrer" className="block hover:text-white">
                Instagram
              </a>
            )}
            {c.contact.facebook && (
              <a href={c.contact.facebook} target="_blank" rel="noopener noreferrer" className="block hover:text-white">
                Facebook
              </a>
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

      {c.contact.showWhatsappButton && wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden>
            <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8h0a9.8 9.8 0 01-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1112 21.8zm8.4-18.2A11.8 11.8 0 002.1 17.8L.4 24l6.3-1.7a11.8 11.8 0 005.6 1.4h0A11.8 11.8 0 0020.4 3.6z" />
          </svg>
        </a>
      )}
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="font-heading text-3xl font-bold text-slate-900 sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-lg text-slate-600">{subtitle}</p>}
    </div>
  );
}
