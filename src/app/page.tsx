/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { demoAvailable, getVitrine, referrerBySlug } from "@/server/vitrine";
import { getPlatformBrand } from "@/server/platform-brand";
import { waLink } from "@/lib/vitrine-schema";
import { LeadForm } from "@/components/lead-form";
import { SiteMobileNav } from "@/components/site-mobile-nav";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const v = await getVitrine();
  const title = v.seo.title || `${v.brand.name} — ${v.brand.tagline}`;
  const description = v.seo.description || v.hero.subtitle;
  return { title: { absolute: title }, description, openGraph: { title, description, images: ["/vitrine/dashboard.webp"] } };
}

function Check({ className = "text-blue-600" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 ${className}`} fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 111.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" />
    </svg>
  );
}

function Browser({ src, alt, className = "", eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
      </div>
      <img src={src} alt={alt} width={1600} height={1000} loading={eager ? "eager" : "lazy"} className="block w-full" />
    </div>
  );
}

function Phone({ src, alt, className = "", eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  // Moldura de celular: borda fina, barra de status com câmera e a tela na proporção certa (nunca esticada).
  return (
    <div className={`self-start rounded-[2rem] bg-slate-900 p-[5px] shadow-2xl shadow-slate-900/30 ring-1 ring-black/40 ${className}`}>
      <div className="overflow-hidden rounded-[1.65rem] bg-white">
        <div className="relative flex h-5 items-center justify-between px-4 text-[8px] font-semibold text-slate-900 sm:h-6 sm:text-[9px]">
          <span>9:41</span>
          <span className="absolute left-1/2 top-1 h-3 w-[30%] -translate-x-1/2 rounded-full bg-slate-900 sm:top-1.5" aria-hidden />
          <span className="flex items-center gap-0.5" aria-hidden>
            <span className="h-1.5 w-2.5 rounded-[2px] border border-slate-900" />
          </span>
        </div>
        <img src={src} alt={alt} width={620} height={1342} loading={eager ? "eager" : "lazy"} className="block aspect-[620/1300] w-full object-cover object-top" />
      </div>
    </div>
  );
}

const FEATURES = [
  {
    tag: "Orçamento",
    title: "Orçamento certo de primeira",
    text: "Escolha o serviço, digite a metragem e aplique um kit: o sistema calcula placas, perfis, parafusos e massa com a perda e a embalagem de compra. Sem esquecer material, sem conta errada.",
    bullets: ["Proposta com a sua marca, logo e cores", "Kits de materiais prontos e editáveis", "Desconto com limite para cada pessoa"],
    desktop: "/vitrine/editor.webp",
  },
  {
    tag: "Proposta",
    title: "O cliente aprova pelo celular",
    text: "Mande o link pelo WhatsApp ou e-mail. O cliente vê uma proposta bonita, com a sua marca, e assina com o dedo. Você sabe quando ele abriu e é avisado na hora em que assinar.",
    bullets: ["Assinatura com data, hora e IP registrados", "Aviso de “cliente abriu a proposta”", "Lista de propostas vencendo com botão para cobrar"],
    phone: "/vitrine/proposta-celular.webp",
    phone2: "/vitrine/assinar-celular.webp",
  },
  {
    tag: "Equipe",
    title: "Equipe organizada e resultado à vista",
    text: "O colaborador monta, o gestor aprova, o administrador vê tudo. E o painel de desempenho mostra quem mais vende, a taxa de fechamento e quanto tempo leva para fechar.",
    bullets: ["Aprovação com comentário e avisos por e-mail", "Desempenho por gestor e por colaborador", "Matrícula, departamento e data de admissão"],
    desktop: "/vitrine/desempenho.webp",
  },
  {
    tag: "Obras",
    title: "Proposta aceita vira obra",
    text: "Assim que o cliente assina, a obra é criada com as etapas do serviço. A equipe marca o que já foi feito e todo mundo acompanha o andamento.",
    bullets: ["Etapas padrão por serviço", "Responsável, datas e progresso", "Cancelamento sempre com justificativa"],
    desktop: "/vitrine/obras.webp",
  },
  {
    tag: "Opcional · site da empresa",
    title: "Quer um site também? Fica pronto no mesmo dia",
    text: "Para quem quer atrair mais clientes: site com a sua marca, serviços com preço, fotos dos trabalhos e botão de WhatsApp. Tudo editável pelo painel, sem programador, e o pedido de orçamento cai direto no sistema.",
    bullets: ["Simulador: o visitante digita a metragem e vê o preço", "Funciona no celular e aparece no Google", "Contrate junto ou depois, em qualquer plano"],
    desktop: "/vitrine/site.webp",
    phone: "/vitrine/site-celular.webp",
  },
];

const EXTRAS = [
  ["📲", "App no celular", "Instala na tela inicial, sem loja de aplicativos."],
  ["✉️", "Avisos por e-mail", "Pedido novo, aprovação, assinatura: cada um recebe o que importa."],
  ["📊", "Excel e CSV", "Exporte clientes, orçamentos, obras e materiais quando quiser."],
  ["📥", "Importa planilha", "Atualize preços de todos os materiais de uma vez pelo Excel."],
  ["🔒", "Seguro", "Dados de cada empresa separados, senhas criptografadas e histórico."],
  ["🔑", "Esqueci a senha", "Cada pessoa recupera o acesso sozinha, por e-mail."],
];

export default async function Home({ searchParams }: { searchParams: Promise<{ indicacao?: string }> }) {
  const refSlug = (await searchParams).indicacao?.toLowerCase().trim();
  const referrer = await referrerBySlug(refSlug);
  const v = await getVitrine();
  const brand = await getPlatformBrand();
  const hasDemo = await demoAvailable(v.demoSlug);
  const wa = waLink(v.contact.whatsapp, v.contact.whatsappMessage);
  const testimonials = v.testimonials.items.filter((d) => d.name.trim() && d.text.trim());
  const primaryHref = wa || "#contato";
  const nav: [string, string][] = [
    ["#recursos", "Recursos"],
    ["#como-funciona", "Como funciona"],
    ...(v.plans.show ? ([["#planos", "Planos"]] as [string, string][]) : []),
    ["#duvidas", "Dúvidas"],
    ["#contato", "Contato"],
  ];

  return (
    <div className="scroll-smooth bg-white text-slate-800">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <a href="#topo" className="flex items-center gap-2 text-lg font-bold text-slate-900">
            {brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt={v.brand.name} className="h-9 w-auto max-w-[200px] object-contain" />
            ) : (
              <>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M9 4h6v3H9zM7 5.5H5.5v15h13v-15H17M8.5 13l2.5 2.5 4.5-5" />
                  </svg>
                </span>
                {v.brand.name}
              </>
            )}
          </a>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            {nav.map(([h, l]) => (
              <a key={h} href={h} className="hover:text-blue-600">
                {l}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:inline-block">
              Entrar
            </Link>
            <a href="#contato" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
              {v.hero.ctaPrimary}
            </a>
            <SiteMobileNav links={[...nav, ["/login", "Entrar (já sou cliente)"]]} />
          </div>
        </div>
      </header>
      {referrer && (
        <div className="bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-900">
          🎁 Você chegou pela indicação de <strong>{referrer.name}</strong>.{" "}
          <a href="#contato" className="font-semibold underline">
            Deixe seu contato
          </a>{" "}
          e a gente mostra o sistema funcionando.
        </div>
      )}

      {/* Topo */}
      <section id="topo" className="relative overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white">
        <div className="pointer-events-none absolute -top-40 right-0 h-[480px] w-[480px] rounded-full bg-blue-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <span className="inline-block rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">{v.hero.badge}</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">{v.hero.title}</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">{v.hero.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={primaryHref}
                target={wa ? "_blank" : undefined}
                rel={wa ? "noopener noreferrer" : undefined}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:-translate-y-0.5 hover:bg-blue-700"
              >
                {wa ? "Falar no WhatsApp" : v.hero.ctaPrimary}
              </a>
              {hasDemo && (
                <a href={`/${v.demoSlug}`} target="_blank" className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-6 py-3 font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">
                  {v.hero.ctaSecondary} ↗
                </a>
              )}
              <a href="#video" className="inline-flex items-center gap-2 px-2 py-3 font-semibold text-blue-700 hover:underline">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-100 text-xs" aria-hidden>
                  ▶
                </span>
                Ver o vídeo (1 min)
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-slate-600">
              {["Sem instalação", "Funciona no celular", "Sem fidelidade"].map((x) => (
                <li key={x} className="flex items-center gap-1.5">
                  <Check /> {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative pb-10 lg:pb-0">
            <Browser eager src="/vitrine/dashboard.webp" alt="Painel com orçamentos, taxa de fechamento e propostas vencendo" />
            <Phone eager src="/vitrine/proposta-celular.webp" alt="Proposta aberta pelo cliente no celular" className="absolute -bottom-2 left-1 w-[30%] min-w-[110px] sm:-left-8 lg:-bottom-10" />
          </div>
        </div>
      </section>

      {/* Para quem */}
      <section className="border-y border-slate-100 bg-slate-50 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-4 text-sm font-medium text-slate-500">
          <span className="text-slate-400">Feito para quem faz</span>
          {["Drywall", "Gesso", "Forros", "Pintura", "Pisos", "Marcenaria", "Reformas"].map((x) => (
            <span key={x} className="font-semibold text-slate-700">
              {x}
            </span>
          ))}
        </div>
      </section>

      {/* Problemas */}
      {v.pains.length > 0 && (
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="mx-auto max-w-2xl text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Se isso acontece na sua empresa, você está perdendo venda</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {v.pains.map((p) => (
                <div key={p.title} className="rounded-2xl border border-red-100 bg-red-50/50 p-6">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-red-100 font-bold text-red-600">✕</div>
                  <h3 className="mt-4 font-semibold text-slate-900">{p.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{p.text}</p>
                </div>
              ))}
            </div>
            <p className="mt-10 text-center text-lg font-semibold text-slate-900">
              Com o {v.brand.name}, o orçamento sai em minutos, o cliente aprova pelo celular e você acompanha tudo.
            </p>
          </div>
        </section>
      )}

      {/* Recursos */}
      <section id="recursos" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl space-y-24 px-4">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="grid items-center gap-10 lg:grid-cols-2">
              <div className={i % 2 ? "lg:order-2" : ""}>
                <span className="text-sm font-semibold uppercase tracking-wide text-blue-600">{f.tag}</span>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{f.title}</h2>
                <p className="mt-4 text-lg text-slate-600">{f.text}</p>
                <ul className="mt-6 space-y-3">
                  {f.bullets.map((b) => (
                    <li key={b} className="flex gap-2 text-slate-700">
                      <Check /> {b}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`relative ${i % 2 ? "lg:order-1" : ""} ${f.phone && f.desktop ? "pb-8" : ""}`}>
                {f.desktop && <Browser src={f.desktop} alt={f.title} />}
                {f.phone && !f.desktop && (
                  <div className="flex items-start justify-center gap-5">
                    <Phone src={f.phone} alt={f.title} className="w-[44%] max-w-[240px]" />
                    {f.phone2 && <Phone src={f.phone2} alt="Assinatura com o dedo no celular" className="mt-12 w-[44%] max-w-[240px]" />}
                  </div>
                )}
                {f.phone && f.desktop && <Phone src={f.phone} alt={`${f.title} no celular`} className="absolute -bottom-10 -right-1 w-[24%] min-w-[84px] max-w-[190px] sm:-right-6" />}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Extras */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">E mais um monte de coisa que ajuda no dia a dia</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {EXTRAS.map(([icon, t, d]) => (
              <div key={t} className="rounded-2xl border border-slate-200 p-6 transition hover:border-blue-200 hover:shadow-md">
                <div className="text-2xl" aria-hidden>
                  {icon}
                </div>
                <h3 className="mt-3 font-semibold text-slate-900">{t}</h3>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      {/* Vídeo de demonstração (só carrega ao dar play) */}
      <section id="video" className="py-20">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Veja funcionando em 1 minuto</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">Do orçamento à obra: metragem, proposta pelo WhatsApp, assinatura no celular e acompanhamento.</p>
          <div className="mt-8 overflow-hidden rounded-2xl bg-slate-900 shadow-2xl ring-1 ring-slate-900/10">
            <video className="block aspect-video w-full" controls playsInline preload="none" poster="/vitrine/demo-capa.jpg">
              <source src="/vitrine/demo.mp4" type="video/mp4" />
            </video>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="bg-slate-900 py-20 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold tracking-tight">Comece em 3 passos</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              ["Conversa rápida", "Você conta como trabalha e a gente mostra o sistema com os seus serviços."],
              ["A gente configura com você", "Logo, cores, preços, materiais e equipe. Se contratar o site, ele já sai no ar."],
              ["Mande a primeira proposta", "Monte o orçamento, envie o link e veja o cliente assinar pelo celular."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-600 text-lg font-bold">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-slate-300">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Depoimentos (só com pelo menos um preenchido) */}
      {testimonials.length > 0 && (
        <section id="depoimentos" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{v.testimonials.title}</h2>
            <div className={`mt-10 grid gap-5 ${testimonials.length === 1 ? "mx-auto max-w-xl" : testimonials.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
              {testimonials.map((d, i) => (
                <figure key={i} className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                  <div className="text-amber-400" aria-label={`${d.stars} de 5 estrelas`}>
                    {"★".repeat(d.stars)}
                    <span className="text-slate-200">{"★".repeat(5 - d.stars)}</span>
                  </div>
                  <blockquote className="mt-3 flex-1 text-slate-700">“{d.text}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-100 font-semibold text-blue-700">
                      {d.name
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold text-slate-900">{d.name}</span>
                      <span className="block text-slate-500">{[d.role, d.city].filter(Boolean).join(" · ")}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Planos */}
      {v.plans.show && v.plans.items.length > 0 && (
        <section id="planos" className="py-20">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{v.plans.title}</h2>
              <p className="mt-4 text-lg text-slate-600">{v.plans.subtitle}</p>
            </div>
            <div className={`mx-auto mt-12 grid gap-6 ${v.plans.items.length >= 3 ? "lg:grid-cols-3" : "max-w-3xl md:grid-cols-2"}`}>
              {v.plans.items.map((p) => {
                const href = waLink(v.contact.whatsapp, `Olá! Tenho interesse no plano ${p.name} do ${v.brand.name}.`) || "#contato";
                return (
                  <div key={p.name} className={`relative flex flex-col rounded-2xl p-7 ${p.highlight ? "bg-blue-600 text-white shadow-2xl shadow-blue-600/30 lg:-my-4 lg:py-11" : "border border-slate-200 bg-white"}`}>
                    {p.highlight && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900">Mais escolhido</span>}
                    <h3 className="text-lg font-semibold">{p.name}</h3>
                    <p className={`mt-1 text-sm ${p.highlight ? "text-blue-100" : "text-slate-500"}`}>{p.description}</p>
                    <div className="mt-5">
                      {p.price ? (
                        <>
                          <span className="text-4xl font-extrabold">{/^\d/.test(p.price) ? `R$ ${p.price}` : p.price}</span>
                          <span className={p.highlight ? "text-blue-100" : "text-slate-500"}>{p.period}</span>
                        </>
                      ) : (
                        <span className="text-3xl font-extrabold">Sob consulta</span>
                      )}
                    </div>
                    <ul className="mt-6 flex-1 space-y-3 text-sm">
                      {p.features.filter(Boolean).map((x) => (
                        <li key={x} className="flex gap-2">
                          <Check className={p.highlight ? "text-white" : "text-blue-600"} /> {x}
                        </li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      target={href.startsWith("http") ? "_blank" : undefined}
                      rel="noopener noreferrer"
                      className={`mt-8 block rounded-xl px-5 py-3 text-center font-semibold transition ${p.highlight ? "bg-white text-blue-700 hover:bg-blue-50" : "bg-slate-900 text-white hover:bg-slate-700"}`}
                    >
                      {p.cta}
                    </a>
                  </div>
                );
              })}
            </div>
            {v.plans.note && <p className="mt-8 text-center text-sm text-slate-500">{v.plans.note}</p>}
            {v.extras.show && v.extras.items.some((x) => x.name.trim()) && (
              <div className="mx-auto mt-14 max-w-4xl">
                <h3 className="text-center text-xl font-bold text-slate-900">{v.extras.title}</h3>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {v.extras.items
                    .filter((x) => x.name.trim())
                    .map((x) => (
                      <div key={x.name} className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
                        <div>
                          <div className="font-semibold text-slate-900">{x.name}</div>
                          {x.description && <p className="mt-1 text-sm text-slate-600">{x.description}</p>}
                        </div>
                        <div className="shrink-0 text-right text-sm font-bold text-blue-700">{x.price ? (/^\d/.test(x.price) ? `R$ ${x.price}` : x.price) : "Sob consulta"}</div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Dúvidas */}
      {v.faq.length > 0 && (
        <section id="duvidas" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">Perguntas frequentes</h2>
            <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
              {v.faq.map((f) => (
                <details key={f.q} className="group px-6 py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                    {f.q}
                    <span className="text-xl text-blue-600 transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contato */}
      <section id="contato" className="relative overflow-hidden bg-gradient-to-br from-blue-700 to-blue-900 py-20 text-white">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{v.finalCta.title}</h2>
            <p className="mt-4 text-lg text-blue-100">{v.finalCta.subtitle}</p>
            <ul className="mt-8 space-y-3 text-blue-50">
              {["Demonstração com os seus serviços", "Ajuda para configurar tudo", "Sem fidelidade e sem taxa de instalação"].map((x) => (
                <li key={x} className="flex gap-2">
                  <Check className="text-amber-300" /> {x}
                </li>
              ))}
            </ul>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-6 py-3.5 font-semibold text-white shadow-lg hover:bg-[#1ebe57]">
                Prefere WhatsApp? Chame agora
              </a>
            )}
          </div>
          <LeadForm button={v.finalCta.button} success={v.finalCta.success} whatsapp={wa} refSlug={referrer ? refSlug : undefined} />
        </div>
      </section>

      <footer className="bg-slate-950 py-10 text-sm text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <div>
            <div className="font-semibold text-white">{v.brand.name}</div>
            <div>{v.brand.tagline}</div>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {v.contact.email && (
              <a href={`mailto:${v.contact.email}`} className="hover:text-white">
                {v.contact.email}
              </a>
            )}
            {v.contact.instagram && (
              <a href={v.contact.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                Instagram
              </a>
            )}
            <Link href="/login" className="hover:text-white">
              Entrar
            </Link>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-6xl px-4 text-xs text-slate-500">© {new Date().getFullYear()} {v.brand.name}</div>
      </footer>

      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" className="fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-105">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden>
            <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8h0a9.8 9.8 0 01-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1112 21.8zm8.4-18.2A11.8 11.8 0 002.1 17.8L.4 24l6.3-1.7a11.8 11.8 0 005.6 1.4h0A11.8 11.8 0 0020.4 3.6z" />
          </svg>
        </a>
      )}
    </div>
  );
}
