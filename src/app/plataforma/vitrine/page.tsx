import { getVitrine } from "@/server/vitrine";
import { PageHeader } from "@/components/ui";
import { VitrineEditor } from "@/components/vitrine-editor";
import { Card } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import { platformLogoAction } from "@/actions/vitrine";
import { getPlatformBrand } from "@/server/platform-brand";

export const metadata = { title: "Página de vendas" };

export default async function VitrinePage() {
  const [v, brand] = await Promise.all([getVitrine(), getPlatformBrand()]);
  return (
    <>
      <PageHeader title="Página de vendas" subtitle="O que aparece na página inicial do OrçaFácil para quem ainda não é cliente." />
      <Card title="Sua marca" className="mb-5">
        <div className="grid gap-6 md:grid-cols-2">
          <ImageUpload
            action={platformLogoAction}
            currentUrl={brand.logoUrl}
            label="Logo do OrçaFácil"
            hint="PNG com fundo transparente fica melhor. Aparece no login de todas as empresas, no app instalado no celular e nesta página de vendas."
            aspect="aspect-[3/1]"
          />
          <div className="text-sm text-slate-600">
            <p>
              <strong>Onde a sua marca aparece:</strong> tela de login (a mesma para todas as empresas), ícone e nome do app instalado no celular, página de vendas e rodapé do painel.
            </p>
            <p className="mt-2">
              <strong>Onde aparece a marca de cada empresa:</strong> dentro do painel dela, nas propostas, no link de acompanhamento da obra e no site dela (se contratado).
            </p>
            <p className="mt-2">A cor e o nome ficam em “Marca e topo”, logo abaixo.</p>
          </div>
        </div>
      </Card>
      <VitrineEditor initial={v} />
    </>
  );
}
