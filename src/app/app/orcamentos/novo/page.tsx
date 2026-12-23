import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { getClient } from "@/server/clients-projects";
import { PageHeader, Alert } from "@/components/ui";
import { BudgetEditor } from "@/components/budget-editor";
import { loadEditorData } from "../editor-data";

export const metadata = { title: "Novo orçamento" };

export default async function NewBudgetPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const ctx = await requireCompany();
  const { cliente } = await searchParams;
  const data = await loadEditorData(ctx);
  const client = cliente ? await getClient(ctx, cliente) : null;
  return (
    <>
      <PageHeader
        title="Novo orçamento"
        back={{ href: "/app/orcamentos", label: "Orçamentos" }}
        actions={
          <Link href="/app/ajuda/novo-orcamento" className="text-sm font-medium text-brand hover:underline">
            ? Como fazer um orçamento
          </Link>
        }
      />
      {data.services.length === 0 ? (
        <Alert tone="warning">
          Cadastre pelo menos um serviço antes de criar orçamentos.{" "}
          {ctx.role === "OWNER" ? <Link href="/app/catalogo" className="font-semibold underline">Cadastrar serviço</Link> : "Peça ao administrador."}
        </Alert>
      ) : (
        <BudgetEditor
          {...data}
          role={ctx.role}
          initial={{ client: client ? { id: client.id, name: client.name, phone: client.phone, email: client.email, address: client.address } : null, address: client?.address ?? {} }}
        />
      )}
    </>
  );
}
