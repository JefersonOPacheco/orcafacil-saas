import Link from "next/link";
import { ClickableRow } from "@/components/clickable-row";
import { requireCompany } from "@/server/auth";
import { listClients } from "@/server/clients-projects";
import { Card, Empty, PageHeader, formatDate } from "@/components/ui";
import { ExportButtons } from "@/components/export-buttons";
import { formatPhone } from "@/lib/br";

export const metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await requireCompany();
  const { q = "" } = await searchParams;
  const rows = await listClients(ctx, q.slice(0, 80), 200);
  return (
    <>
      <PageHeader
        title="Clientes"
        actions={
          <>
            {ctx.role !== "COLLABORATOR" && <ExportButtons kind="clientes" />}
            <Link href="/app/clientes/novo" className="btn-primary">
              + Novo cliente
            </Link>
          </>
        }
      />
      <Card padded={false}>
        <form className="flex gap-2 border-b border-slate-100 p-3">
          <input name="q" defaultValue={q} placeholder="Buscar por nome, telefone, e-mail ou documento" className="input" />
          <button className="btn-secondary">Buscar</button>
        </form>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Contato</th>
                  <th className="hidden md:table-cell">Cidade</th>
                  <th className="text-right">Orçamentos</th>
                  <th className="hidden sm:table-cell">Desde</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <ClickableRow key={c.id} href={`/app/clientes/${c.id}`} className="hover:bg-slate-50">
                    <td>
                      <Link href={`/app/clientes/${c.id}`} className="font-medium hover:text-brand">
                        {c.name}
                      </Link>
                    </td>
                    <td className="text-slate-600">{[formatPhone(c.phone), c.email].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="hidden text-slate-600 md:table-cell">{c.address?.city ?? "—"}</td>
                    <td className="text-right tabular-nums">{c.budgets}</td>
                    <td className="hidden text-slate-500 sm:table-cell">{formatDate(c.createdAt)}</td>
                  </ClickableRow>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nenhum cliente" text={q ? "Tente outra busca." : "Os clientes aparecem aqui ao criar orçamentos ou receber pedidos pelo site."} />
        )}
      </Card>
    </>
  );
}
