import { getVitrine } from "@/server/vitrine";
import { PageHeader } from "@/components/ui";
import { VitrineEditor } from "@/components/vitrine-editor";

export const metadata = { title: "Página de vendas" };

export default async function VitrinePage() {
  const v = await getVitrine();
  return (
    <>
      <PageHeader title="Página de vendas" subtitle="O que aparece na página inicial do OrçaFácil para quem ainda não é cliente." />
      <VitrineEditor initial={v} />
    </>
  );
}
