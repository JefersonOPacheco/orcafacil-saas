import Link from "next/link";
import { requireCompany } from "@/server/auth";
import { listKits, listMaterials, listServices } from "@/server/catalog";
import { Badge, Card, PageHeader } from "@/components/ui";
import { KitForm } from "@/components/catalog-forms";
import { ActionButton } from "@/components/forms";
import { deleteKitAction } from "@/actions/catalog";
import { expandKit, formatMoney, unitShort } from "@/lib/calc";
import { CatalogTabs } from "../tabs";

export const metadata = { title: "Kits" };

export default async function KitsPage({ searchParams }: { searchParams: Promise<{ editar?: string; novo?: string }> }) {
  const ctx = await requireCompany(["OWNER"]);
  const sp = await searchParams;
  const [kits, materials, services] = await Promise.all([listKits(ctx.companyId), listMaterials(ctx.companyId), listServices(ctx.companyId)]);
  const editing = sp.editar ? kits.find((k) => k.id === sp.editar) : null;
  const svcList = services.map((s) => ({ id: s.id, name: s.name, unit: s.unit }));
  // Kits na ordem dos serviços (mesma ordem de "Serviços e preços"); kits sem serviço por último.
  const order = (id: string | null) => {
    const i = services.findIndex((s) => s.id === id);
    return i < 0 ? 999 : i;
  };
  const sorted = [...kits].sort((a, b) => order(a.serviceId) - order(b.serviceId) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return (
    <>
      <PageHeader title="Serviços e materiais" subtitle="Kits são receitas: quanto de cada material vai em cada m², metro ou unidade do serviço." />
      <CatalogTabs current="kits" />
      {editing || sp.novo ? (
        <Card title={editing ? `Editar kit: ${editing.name}` : "Novo kit"} actions={<Link href="/app/catalogo/kits" className="text-sm text-slate-500">Fechar</Link>}>
          <KitForm
            materials={materials}
            services={svcList}
            initial={
              editing
                ? {
                    id: editing.id,
                    name: editing.name,
                    description: editing.description,
                    serviceId: editing.serviceId,
                    active: editing.active,
                    items: editing.rules.map((r) => ({ materialId: r.materialId, consumptionPerUnit: r.consumptionPerUnit, wastePercent: r.wastePercent })),
                  }
                : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex justify-end">
            <Link href="/app/catalogo/kits?novo=1" className="btn-primary">
              + Novo kit
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sorted.map((k) => {
              const svc = services.find((s) => s.id === k.serviceId);
              // Custo médio por unidade do serviço (com 100 unidades o arredondamento da embalagem pesa pouco).
              const per100 = expandKit(100, k.rules).reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
              return (
                <div key={k.id} className="card p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{k.name}</div>
                      <div className="text-sm text-slate-500">{k.description}</div>
                    </div>
                    {!k.active && <Badge>Inativo</Badge>}
                  </div>
                  <div className="mt-3 text-xs text-slate-500">
                    {svc?.name ?? "Qualquer serviço"} · {k.rules.length} materiais · ≈ {formatMoney(Math.round(per100 / 100))}/{unitShort(svc?.unit ?? "m2")} em material
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Link href={`/app/catalogo/kits?editar=${k.id}`} className="btn-secondary btn-sm">
                      Editar
                    </Link>
                    <ActionButton action={deleteKitAction} fields={{ id: k.id }} className="btn-ghost btn-sm text-red-600" confirmText={`Excluir o kit "${k.name}"?`}>
                      Excluir
                    </ActionButton>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
