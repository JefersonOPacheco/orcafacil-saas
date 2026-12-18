import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getClient } from "@/server/clients-projects";
import { budgetScope } from "@/server/budgets";
import { db, schema } from "@/db";
import { and, desc, eq } from "drizzle-orm";
import { Card, Empty, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/client-form";
import { BudgetTable } from "@/components/budget-table";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const client = await getClient(ctx, id);
  if (!client) notFound();
  const b = schema.budgets;
  const budgets = await db
    .select({
      id: b.id, number: b.number, status: b.status, expiresAt: b.expiresAt, totalCents: b.totalCents, serviceName: b.serviceName,
      quantity: b.quantity, serviceUnit: b.serviceUnit, unknownQuantity: b.unknownQuantity, serviceCount: b.serviceCount, createdAt: b.createdAt, source: b.source,
      clientName: schema.clients.name, ownerName: schema.users.name,
    })
    .from(b)
    .innerJoin(schema.clients, eq(schema.clients.id, b.clientId))
    .leftJoin(schema.users, eq(schema.users.id, b.createdById))
    .where(and(await budgetScope(ctx), eq(b.clientId, id)))
    .orderBy(desc(b.createdAt));
  const wa = client.phone.replace(/\D/g, "");
  return (
    <>
      <PageHeader
        title={client.name}
        back={{ href: "/app/clientes", label: "Clientes" }}
        actions={
          <>
            {wa && (
              <a href={`https://wa.me/${wa.length <= 11 ? "55" + wa : wa}`} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                WhatsApp
              </a>
            )}
            <Link href={`/app/orcamentos/novo?cliente=${client.id}`} className="btn-primary">
              + Orçamento para este cliente
            </Link>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Dados" className="lg:col-span-3">
          <ClientForm client={{ ...client, address: client.address as Record<string, string> }} />
        </Card>
        <Card title="Orçamentos" className="lg:col-span-2" padded={false}>
          {budgets.length ? <BudgetTable rows={budgets} showOwner={false} /> : <Empty title="Nenhum orçamento ainda" />}
        </Card>
      </div>
    </>
  );
}
