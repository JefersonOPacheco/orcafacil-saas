import { notFound, redirect } from "next/navigation";
import { requireCompany } from "@/server/auth";
import { getBudget } from "@/server/budgets";
import { PageHeader } from "@/components/ui";
import { BudgetEditor } from "@/components/budget-editor";
import { EDITABLE } from "@/lib/budget-status";
import { loadEditorData } from "../../editor-data";

export const metadata = { title: "Editar orçamento" };

export default async function EditBudgetPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCompany();
  const { id } = await params;
  const b = await getBudget(ctx, id);
  if (!b) notFound();
  if (!EDITABLE.includes(b.status) || (ctx.role === "COLLABORATOR" && b.status === "PENDING_APPROVAL")) redirect(`/app/orcamentos/${id}`);
  const data = await loadEditorData(ctx);
  return (
    <>
      <PageHeader title={b.status === "REQUEST" ? `Montar proposta — pedido nº ${b.number}` : `Editar orçamento nº ${b.number}`} back={{ href: `/app/orcamentos/${id}`, label: "Voltar" }} />
      <BudgetEditor
        {...data}
        role={ctx.role}
        initial={{
          id: b.id,
          client: b.client ? { id: b.client.id, name: b.client.name, phone: b.client.phone, email: b.client.email } : null,
          serviceId: b.serviceId,
          quantity: b.unknownQuantity ? undefined : b.quantity,
          items: b.items.map((i) => ({ ...i, unitPriceCents: i.costCents ?? i.unitPriceCents })),
          extraCents: b.extraCents,
          extraLabel: b.extraLabel,
          discountPercent: b.discountPercent,
          materialsMode: b.materialsMode,
          materialsMarkupPercent: b.materialsMarkupPercent,
          freightCents: b.freightCents,
          freightKm: b.freightKm,
          freightOrigin: b.freightOrigin,
          startDate: b.startDate,
          endDate: b.endDate,
          workDays: b.workDays,
          workStart: b.workStart,
          workEnd: b.workEnd,
          siteType: b.siteType,
          siteNotes: b.siteNotes,
          validityDays: b.validityDays,
          notes: b.notes,
          address: b.address,
          assignedToId: b.assignedToId,
          requestMessage: b.requestMessage,
        }}
      />
    </>
  );
}
