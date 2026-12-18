import type { Metadata } from "next";
import { getPublicTracking } from "@/server/tracking";
import { themeCssVars } from "@/lib/site-schema";
import { waLink } from "@/lib/vitrine-schema";
import { formatPhone } from "@/lib/br";
import { PhotoGallery } from "@/components/photo-gallery";
import { describeDays } from "@/lib/schedule";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acompanhe sua obra", robots: { index: false, follow: false }, referrer: "no-referrer" };

const fmt = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const fmtDay = (iso: string | null) => (iso ? fmt(iso + "T12:00:00") : "");

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getPublicTracking(token);

  if (!t) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold">Link indisponível</h1>
          <p className="mt-2 text-sm text-slate-600">Este link de acompanhamento não existe ou foi trocado. Peça o link atualizado à empresa.</p>
        </div>
      </main>
    );
  }

  const wa = waLink(t.contact.whatsapp, `Olá! Estou acompanhando a obra "${t.projectName}" e tenho uma dúvida.`);
  const header = (
    <header className="border-b-4 border-brand bg-white">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
        {t.company.logoAssetId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/assets/${t.company.logoAssetId}`} alt={t.company.name} className="h-10 max-w-[160px] object-contain" />
        ) : (
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-brand text-lg font-bold text-brand-contrast">{t.company.name.charAt(0)}</div>
        )}
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900">{t.company.name}</div>
          <div className="text-xs text-slate-500">Acompanhamento da obra</div>
        </div>
      </div>
    </header>
  );
  const contactBox = (
    <div className="card p-5 text-center">
      <p className="text-sm text-slate-600">Ficou com alguma dúvida sobre a obra?</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95">
            Falar no WhatsApp
          </a>
        )}
        {t.contact.phone && (
          <a href={`tel:${t.contact.phone.replace(/[^\d+]/g, "")}`} className="btn-secondary">
            Ligar {formatPhone(t.contact.phone)}
          </a>
        )}
      </div>
    </div>
  );

  if (!t.open) {
    return (
      <div style={themeCssVars(t.theme) as React.CSSProperties} className="min-h-screen bg-slate-100">
        {header}
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
          <div className="card p-8 text-center">
            <h1 className="text-lg font-semibold text-slate-900">{t.state.reason === "cancelled" ? "Acompanhamento indisponível" : "Acompanhamento encerrado"}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {t.state.reason === "cancelled"
                ? `A obra "${t.projectName}" não está mais em andamento.`
                : `A obra "${t.projectName}" foi concluída${t.finishedAt ? ` em ${fmt(t.finishedAt)}` : ""} e este link ficou disponível até ${fmt(t.state.closesAt)}. Obrigado pela confiança!`}
            </p>
          </div>
          {contactBox}
        </main>
      </div>
    );
  }

  const total = t.stages.length;
  const done = t.stages.filter((s) => s.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const currentIdx = t.stages.findIndex((s) => !s.done);
  const finished = t.status === "DONE";
  const city = [t.address.district, t.address.city].filter(Boolean).join(" · ");
  const photosOf = (stageId: string | null) => t.photos.filter((p) => (p.stageId ?? null) === stageId);
  const loose = photosOf(null).concat(t.photos.filter((p) => p.stageId && !t.stages.some((s) => s.id === p.stageId)));
  const toGallery = (list: typeof t.photos, label: string) =>
    list.map((p) => ({ id: p.id, thumb: `/acompanhar/${token}/foto/${p.id}?t=thumb`, full: `/acompanhar/${token}/foto/${p.id}`, caption: p.caption, label }));

  return (
    <div style={themeCssVars(t.theme) as React.CSSProperties} className="min-h-screen bg-slate-100">
      {header}
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-8">
        <section className="card overflow-hidden">
          <div className="bg-brand px-5 py-6 text-brand-contrast sm:px-6">
            <p className="text-sm opacity-90">{t.clientFirstName ? `Olá, ${t.clientFirstName}! ` : ""}Acompanhe aqui a sua obra.</p>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl">{t.projectName}</h1>
            {city && <p className="mt-1 text-sm opacity-90">{city}</p>}
          </div>
          <div className="px-5 py-5 sm:px-6">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-600">{finished ? "Obra concluída" : "Andamento"}</span>
              <span className="text-2xl font-bold tabular-nums text-slate-900">{finished ? 100 : pct}%</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={finished ? 100 : pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${finished ? 100 : pct}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500">Etapas</dt>
                <dd className="font-semibold">
                  {done} de {total}
                </dd>
              </div>
              {t.startDate && (
                <div>
                  <dt className="text-xs text-slate-500">Início</dt>
                  <dd className="font-semibold">{fmtDay(t.startDate)}</dd>
                </div>
              )}
              {finished ? (
                <div>
                  <dt className="text-xs text-slate-500">Concluída em</dt>
                  <dd className="font-semibold">{fmt(t.finishedAt)}</dd>
                </div>
              ) : (
                t.endDate && (
                  <div>
                    <dt className="text-xs text-slate-500">Previsão de término</dt>
                    <dd className="font-semibold">{fmtDay(t.endDate)}</dd>
                  </div>
                )
              )}
            </dl>
            {t.status === "PAUSED" && (
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">A obra está pausada no momento. Fale com a {t.company.name} para saber quando ela volta.</p>
            )}
            {!finished && t.status !== "PAUSED" && (
              <p className="mt-3 text-sm text-slate-600">
                Equipe na obra: <strong>{describeDays(t.workDays)}</strong>, das {t.workStart} às {t.workEnd}.
              </p>
            )}
            {finished && t.state.closesAt && (
              <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                🎉 Obra entregue! Este acompanhamento fica disponível até {fmt(t.state.closesAt)}. Se quiser guardar as fotos, abra e salve no seu celular.
              </p>
            )}
          </div>
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="etapas">
          <h2 id="etapas" className="text-base font-semibold text-slate-900">
            Etapas da obra
          </h2>
          <ol className="mt-4">
            {t.stages.map((s, i) => {
              const isCurrent = !finished && i === currentIdx;
              const photos = photosOf(s.id);
              return (
                <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < t.stages.length - 1 && <span className={`absolute left-[13px] top-8 h-[calc(100%-1.5rem)] w-0.5 ${s.done ? "bg-emerald-400" : "bg-slate-200"}`} aria-hidden />}
                  <span
                    className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      s.done ? "bg-emerald-500 text-white" : isCurrent ? "bg-brand text-brand-contrast ring-4 ring-brand/20" : "border-2 border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    {s.done ? "✓" : i + 1}
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-medium ${s.done || isCurrent ? "text-slate-900" : "text-slate-500"}`}>{s.name}</span>
                      {isCurrent && (t.status === "PAUSED" ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Pausada</span> : <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">Em andamento</span>)}
                    </div>
                    {s.description && <p className="text-sm text-slate-500">{s.description}</p>}
                    {s.done && s.doneAt && <p className="text-xs text-emerald-700">Concluída em {fmt(s.doneAt)}</p>}
                    {photos.length > 0 && (
                      <div className="mt-3">
                        <PhotoGallery photos={toGallery(photos, s.name)} className="grid grid-cols-3 gap-2 sm:grid-cols-4" />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
            {!t.stages.length && <li className="text-sm text-slate-500">A empresa ainda vai cadastrar as etapas.</li>}
          </ol>
        </section>

        {loose.length > 0 && (
          <section className="card p-5 sm:p-6">
            <h2 className="mb-3 text-base font-semibold text-slate-900">Mais fotos</h2>
            <PhotoGallery photos={toGallery(loose, "Fotos da obra")} />
          </section>
        )}

        {contactBox}
        <p className="pb-4 text-center text-xs text-slate-400">Página atualizada pela equipe da {t.company.name}.</p>
      </main>
    </div>
  );
}
