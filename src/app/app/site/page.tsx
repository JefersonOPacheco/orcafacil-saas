import Link from "next/link";
import { FilePicker } from "@/components/file-picker";
import { redirect } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getSettings, listPortfolio } from "@/server/settings";
import { Card, PageHeader, Tabs } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { ImageUpload } from "@/components/image-upload";
import { ContentEditor, ThemeEditor } from "@/components/site-editors";
import { companyPlan } from "@/server/plan";
import { addPortfolioAction, deletePortfolioAction, slotImageAction, updatePortfolioAction } from "@/actions/site";

export const metadata = { title: "Meu site e marca" };

const TABS = [
  { key: "marca", label: "Marca e cores" },
  { key: "textos", label: "Textos do site" },
  { key: "imagens", label: "Imagens e portfólio" },
];
/** Empresa sem site: só o que aparece nas propostas e no painel. */
const TABS_NO_SITE = [
  { key: "marca", label: "Marca e cores" },
  { key: "contato", label: "Contato" },
];

const img = (id: string | null) => (id ? `/api/assets/${id}` : null);

export default async function SitePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await requireCompany(["OWNER"]);
  const { aba = "marca" } = await searchParams;
  if (aba === "propostas") redirect("/app/empresa");
  const [settings, plan] = await Promise.all([getSettings(ctx.companyId), companyPlan(ctx.companyId)]);
  const tabs = plan.siteEnabled ? TABS : TABS_NO_SITE;
  const tab = tabs.some((t) => t.key === aba) ? aba : "marca";

  if (!plan.siteEnabled) {
    return (
      <>
        <PageHeader title="Minha marca" subtitle="Logo, cores e contato aparecem nas propostas, no link de acompanhamento da obra e no painel." />
        <Tabs current={tab} items={tabs.map((t) => ({ ...t, href: `/app/site?aba=${t.key}` }))} />
        {tab === "marca" ? (
          <div className="space-y-6">
            <Card title="Logo e ícone">
              <div className="grid gap-6 md:grid-cols-2">
                <ImageUpload action={slotImageAction} fields={{ slot: "logo" }} currentUrl={img(settings.logoAssetId)} label="Logo" hint="De preferência PNG com fundo transparente. Aparece no painel e nas propostas." aspect="aspect-[3/1]" />
                <ImageUpload action={slotImageAction} fields={{ slot: "favicon" }} currentUrl={img(settings.faviconAssetId)} label="Ícone do aplicativo" hint="Imagem quadrada." aspect="aspect-square max-w-[140px]" />
              </div>
            </Card>
            <Card title="Cores">
              <ThemeEditor initial={settings.theme} companyName={ctx.companyName} logoUrl={img(settings.logoAssetId)} />
            </Card>
          </div>
        ) : (
          <Card title="Contato que aparece nas propostas">
            <ContentEditor initial={settings.content} only="contact" />
          </Card>
        )}
        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <strong>Quer um site próprio da sua empresa?</strong> Com a sua marca, simulador de preço e pedido de orçamento caindo direto aqui no sistema.{" "}
          <Link href="/app/suporte" className="font-semibold underline">
            Fale com a gente
          </Link>
          .
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Meu site e marca"
        subtitle={
          <>
            Seu site público:{" "}
            <Link href={`/${ctx.companySlug}`} target="_blank" className="font-medium text-brand hover:underline">
              /{ctx.companySlug}
            </Link>
          </>
        }
        actions={
          <Link href={`/${ctx.companySlug}`} target="_blank" className="btn-secondary">
            Abrir site ↗
          </Link>
        }
      />
      <Tabs current={tab} items={TABS.map((t) => ({ ...t, href: `/app/site?aba=${t.key}` }))} />

      {tab === "marca" && (
        <div className="space-y-6">
          <Card title="Logo e ícone">
            <div className="grid gap-6 md:grid-cols-2">
              <ImageUpload action={slotImageAction} fields={{ slot: "logo" }} currentUrl={img(settings.logoAssetId)} label="Logo" hint="De preferência PNG com fundo transparente. Aparece no site, no painel e nas propostas." aspect="aspect-[3/1]" />
              <ImageUpload action={slotImageAction} fields={{ slot: "favicon" }} currentUrl={img(settings.faviconAssetId)} label="Ícone da aba do navegador" hint="Imagem quadrada." aspect="aspect-square max-w-[140px]" />
            </div>
          </Card>
          <Card title="Cores e estilo">
            <ThemeEditor initial={settings.theme} companyName={ctx.companyName} logoUrl={img(settings.logoAssetId)} />
          </Card>
        </div>
      )}

      {tab === "textos" && (
        <Card title="Seções do site">
          <ContentEditor initial={settings.content} />
        </Card>
      )}

      {tab === "imagens" && <ImagesTab companyId={ctx.companyId} hero={settings.heroAssetId} about={settings.aboutAssetId} />}

    </>
  );
}

async function ImagesTab({ companyId, hero, about }: { companyId: string; hero: string | null; about: string | null }) {
  const items = await listPortfolio(companyId);
  return (
    <div className="space-y-6">
      <Card title="Fotos das seções">
        <div className="grid gap-6 md:grid-cols-2">
          <ImageUpload action={slotImageAction} fields={{ slot: "hero" }} currentUrl={img(hero)} label="Foto de fundo do topo" hint="Horizontal, de boa qualidade. Sem foto, o topo usa a cor principal." />
          <ImageUpload action={slotImageAction} fields={{ slot: "about" }} currentUrl={img(about)} label='Foto da seção "Quem somos"' />
        </div>
      </Card>

      <Card title={`Portfólio (${items.length})`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-lg border border-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/assets/${p.assetId}`} alt={p.title} className={`aspect-video w-full object-cover ${p.active ? "" : "opacity-40"}`} />
              <ActionForm action={updatePortfolioAction} success="Salvo." className="space-y-2 p-3">
                <input type="hidden" name="id" value={p.id} />
                <input name="title" defaultValue={p.title} className="input py-1" placeholder="Título" required />
                <input name="description" defaultValue={p.description} className="input py-1 text-xs" placeholder="Descrição" />
                <div className="flex gap-2">
                  <input name="category" defaultValue={p.category} className="input py-1 text-xs" placeholder="Categoria" />
                  <input name="sortOrder" defaultValue={p.sortOrder} className="input w-16 py-1 text-xs" inputMode="numeric" aria-label="Ordem" />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" name="active" defaultChecked={p.active} /> Visível no site
                </label>
                <SubmitButton className="btn-secondary btn-sm w-full">Salvar</SubmitButton>
              </ActionForm>
              <div className="px-3 pb-3">
                <ActionButton action={deletePortfolioAction} fields={{ id: p.id }} className="btn-ghost btn-sm w-full text-red-600" confirmText="Excluir esta foto?">
                  Excluir
                </ActionButton>
              </div>
            </div>
          ))}
          <div className="rounded-lg border border-dashed border-slate-300 p-4">
            <div className="mb-3 text-sm font-semibold">Adicionar foto</div>
            <ActionForm action={addPortfolioAction} success="Foto adicionada." resetOnSuccess className="space-y-2">
              <FilePicker name="file" required accept="image/png,image/jpeg,image/webp" buttonText="Escolher foto" emptyText="Nenhuma foto escolhida" />
              <input name="title" required className="input py-1" placeholder="Título (ex.: Forro com sanca)" />
              <input name="description" className="input py-1 text-xs" placeholder="Descrição" />
              <input name="category" className="input py-1 text-xs" placeholder="Categoria (ex.: Forro)" />
              <SubmitButton className="btn-primary btn-sm w-full" pendingText="Enviando...">
                Enviar foto
              </SubmitButton>
            </ActionForm>
          </div>
        </div>
      </Card>
    </div>
  );
}
