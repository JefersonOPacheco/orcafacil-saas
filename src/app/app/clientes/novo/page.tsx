import { requireCompany } from "@/server/auth";
import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";

export const metadata = { title: "Novo cliente" };

export default async function NewClientPage() {
  await requireCompany();
  return (
    <>
      <PageHeader title="Novo cliente" back={{ href: "/app/clientes", label: "Clientes" }} />
      <Card>
        <ClientForm />
      </Card>
    </>
  );
}
