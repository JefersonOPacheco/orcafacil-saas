import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { HELP_CATEGORIES, searchHelp } from "@/lib/help";
import { helpForMe } from "./help-data";
import { SupportBox } from "./support-box";

export const metadata = { title: "Central de ajuda" };

/** Central de ajuda: manuais passo a passo, por assunto, com busca. */
export default async function HelpPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const all = await helpForMe();
  const found = q ? searchHelp(all, q) : null;
  const popular = ["novo-orcamento", "enviar-proposta", "medidas", "obras", "pedidos", "primeiros-passos"]
    .map((s) => all.find((a) => a.slug === s))
    .filter((a): a is (typeof all)[number] => !!a)
    .slice(0, 4);

  return (
    <>
      <PageHeader title="Central de ajuda" subtitle="Manuais passo a passo de tudo o que dá para fazer no sistema." />

      <form action="/app/ajuda" role="search" className="mb-8 flex gap-2">
        <input name="q" type="search" defaultValue={q} aria-label="Buscar na ajuda" placeholder="O que você quer fazer? Ex.: enviar proposta, desconto, fotos" className="input flex-1" />
        <button className="btn-primary shrink-0">Buscar</button>
      </form>

      {found ? (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-slate-700">
            {found.length ? `${found.length} ${found.length === 1 ? "manual encontrado" : "manuais encontrados"} para “${q}”` : `Nada encontrado para “${q}”`}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {found.map((a) => (
              <ArticleCard key={a.slug} slug={a.slug} title={a.title} summary={a.summary} category={a.category} />
            ))}
          </div>
          {!found.length && <SupportBox text="Tente outra palavra, ou mande sua dúvida para o suporte." />}
          <Link href="/app/ajuda" className="mt-6 inline-block text-sm font-medium text-brand hover:underline">
            ← Ver todos os manuais
          </Link>
        </section>
      ) : (
        <>
          {popular.length > 0 && (
            <section className="mb-10">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Mais procurados</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {popular.map((a) => (
                  <Link key={a.slug} href={`/app/ajuda/${a.slug}`} className="rounded-2xl bg-brand p-5 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="font-semibold leading-snug">{a.title}</div>
                    <div className="mt-2 text-sm text-white/80">{a.steps.length} passos →</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <div className="space-y-8">
            {HELP_CATEGORIES.map((cat) => {
              const list = all.filter((a) => a.category === cat);
              if (!list.length) return null;
              return (
                <section key={cat}>
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{cat}</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {list.map((a) => (
                      <ArticleCard key={a.slug} slug={a.slug} title={a.title} summary={a.summary} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
          <SupportBox text="Não achou o que precisava? A gente responde por aqui mesmo." />
        </>
      )}
    </>
  );
}

function ArticleCard({ slug, title, summary, category }: { slug: string; title: string; summary: string; category?: string }) {
  return (
    <Link href={`/app/ajuda/${slug}`} className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand/40 hover:shadow-sm">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-sm text-brand">?</span>
      <span className="min-w-0">
        {category && <span className="block text-xs font-medium text-slate-400">{category}</span>}
        <span className="block font-semibold text-slate-900 group-hover:text-brand">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-500">{summary}</span>
      </span>
    </Link>
  );
}
