import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { HELP } from "@/lib/help";
import { helpForMe } from "../help-data";
import { SupportBox } from "../support-box";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = HELP.find((x) => x.slug === slug);
  return { title: a ? `${a.title} · Ajuda` : "Ajuda" };
}

/** Um manual: passos numerados, dicas, botão para abrir a tela e manuais relacionados. */
export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = await helpForMe();
  const a = all.find((x) => x.slug === slug);
  if (!a) notFound();
  const related = (a.related ?? []).map((s) => all.find((x) => x.slug === s)).filter((x): x is (typeof all)[number] => !!x);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={a.title} subtitle={a.summary} back={{ href: "/app/ajuda", label: "Central de ajuda" }} />

      <ol className="space-y-3">
        {a.steps.map((s, i) => (
          <li key={i} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900">{s.t}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>

      {a.tips && a.tips.length > 0 && (
        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:p-5">
          <div className="mb-1 font-semibold">💡 Dicas</div>
          <ul className="list-disc space-y-1 pl-5">
            {a.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {a.open && (
        <Link href={a.open.href} className="btn-primary mt-6 w-full py-3 sm:w-auto">
          {a.open.label} →
        </Link>
      )}

      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Veja também</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {related.map((r) => (
              <Link key={r.slug} href={`/app/ajuda/${r.slug}`} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 hover:border-brand/40 hover:text-brand">
                {r.title} →
              </Link>
            ))}
          </div>
        </section>
      )}

      <SupportBox text="Se algo não funcionou como está aqui, fale com o suporte." />
    </div>
  );
}
