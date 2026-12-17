import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { getSettings, listPortfolio } from "@/server/settings";
import { Card, PageHeader, Tabs } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { ImageUpload } from "@/components/image-upload";
import { ContentEditor, ThemeEditor } from "@/components/site-editors";
import { addPortfolioAction, deletePortfolioAction, saveBusinessAction, slotImageAction, updatePortfolioAction } from "@/actions/site";

export const metadata = { title: "Meu site e marca" };

const TABS = [
  { key: "marca", label: "Marca e cores" },
  { key: "textos", label: "Textos do site" },
  { key: "imagens", label: "Imagens e portfólio" },
  { key: "propostas", label: "Dados da empresa e propostas" },
];

const img = (id: string | null) => (id ? `/api/assets/${id}` : null);

export default async function SitePage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await requireCompany(["OWNER"]);
  const { aba = "marca" } = await searchParams;
  const tab = TABS.some((t) => t.key === aba) ? aba : "marca";
  const settings = await getSettings(ctx.companyId);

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

      {tab === "propostas" && (
        <Card title="Dados que aparecem nas propostas">
          <ActionForm action={saveBusinessAction} success="Dados salvos." className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="label">Nome da empresa (exibição)</span>
                <input name="companyName" defaultValue={ctx.companyName} className="input" required />
              </label>
              <label className="block">
                <span className="label">Razão social</span>
                <input name="legalName" defaultValue={settings.business.legalName} className="input" />
              </label>
              <label className="block">
                <span className="label">CNPJ / CPF</span>
                <input name="document" defaultValue={settings.business.document} className="input" />
              </label>
              <label className="block">
                <span className="label">Validade padrão da proposta (dias)</span>
                <input name="validityDays" type="number" min={1} max={365} defaultValue={settings.business.validityDays} className="input" />
              </label>
              <label className="block">
                <span className="label">Desconto máximo do colaborador (%)</span>
                <input name="maxDiscountCollaborator" inputMode="decimal" defaultValue={settings.business.maxDiscountCollaborator} className="input" />
              </label>
            </div>
            <label className="block">
              <span className="label">Condições de pagamento</span>
              <textarea name="paymentTerms" defaultValue={settings.business.paymentTerms} className="input min-h-20" maxLength={1000} />
            </label>
            <label className="block">
              <span className="label">Termos da proposta</span>
              <textarea name="proposalTerms" defaultValue={settings.business.proposalTerms} className="input min-h-28" maxLength={2000} />
            </label>
            <SubmitButton>Salvar</SubmitButton>
          </ActionForm>
        </Card>
      )}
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
              <input type="file" name="file" required accept="image/png,image/jpeg,image/webp" className="block w-full text-xs" />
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
