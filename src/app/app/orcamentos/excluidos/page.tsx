import { requireCompany } from "@/server/auth";
import { listDeletedBudgets } from "@/server/budgets";
import { Card, Empty, PageHeader, formatDate } from "@/components/ui";
import { formatMoney } from "@/lib/calc";
import { statusLabel } from "@/lib/budget-status";

export const metadata = { title: "Orçamentos excluídos" };

type Meta = {
  number?: number;
  status?: string;
  client?: string;
  service?: string;
  totalCents?: number;
  signedAt?: string | null;
  project?: { name: string; status: string; photos: number } | null;
  // obra excluída sozinha
  name?: string;
  photos?: number;
  stagesDone?: number;
  stages?: number;
};

export default async function DeletedBudgetsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const all = await listDeletedBudgets(ctx);
  const rows = all.filter((r) => r.action === "budget.delete");
  const obras = all.filter((r) => r.action === "project.delete");
  return (
    <>
      <PageHeader title="Excluídos" subtitle="Histórico de orçamentos e obras excluídos, com quem excluiu e quando. Só o administrador vê." back={{ href: "/app/orcamentos", label: "Orçamentos" }} />
      <Card title="Orçamentos" padded={false}>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Excluído em</th>
                  <th>Orçamento</th>
                  <th>Cliente</th>
                  <th>Situação</th>
                  <th className="text-right">Valor</th>
                  <th>Obra apagada junto</th>
                  <th>Por</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const m = (r.meta ?? {}) as Meta;
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-sm">{formatDate(r.createdAt, true)}</td>
                      <td className="text-sm">
                        <span className="font-medium">nº {m.number ?? "—"}</span>
                        {m.service && <div className="text-xs text-slate-500">{m.service}</div>}
                      </td>
                      <td className="text-sm">{m.client || "—"}</td>
                      <td className="text-sm">
                        {m.status ? statusLabel(m.status as never) : "—"}
                        {m.signedAt && <div className="text-xs text-amber-700">assinado em {formatDate(m.signedAt)}</div>}
                      </td>
                      <td className="text-right text-sm tabular-nums">{typeof m.totalCents === "number" ? formatMoney(m.totalCents) : "—"}</td>
                      <td className="text-sm">{m.project ? `Sim${m.project.photos ? ` (${m.project.photos} fotos)` : ""}` : "—"}</td>
                      <td className="text-sm">{r.by ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhum orçamento excluído" />
        )}
      </Card>
      {obras.length > 0 && (
        <Card title="Obras excluídas sozinhas" padded={false} className="mt-6">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Excluída em</th>
                  <th>Obra</th>
                  <th>Cliente</th>
                  <th>Andamento</th>
                  <th>Fotos</th>
                  <th>Por</th>
                </tr>
              </thead>
              <tbody>
                {obras.map((r) => {
                  const m = (r.meta ?? {}) as Meta;
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap text-sm">{formatDate(r.createdAt, true)}</td>
                      <td className="text-sm font-medium">{m.name ?? "—"}</td>
                      <td className="text-sm">{m.client || "—"}</td>
                      <td className="text-sm">{typeof m.stages === "number" ? `${m.stagesDone ?? 0}/${m.stages} etapas` : "—"}</td>
                      <td className="text-sm">{m.photos ?? 0}</td>
                      <td className="text-sm">{r.by ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
