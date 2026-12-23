import Link from "next/link";
import { ClickableRow } from "@/components/clickable-row";
import { Badge, formatDate } from "./ui";
import { effectiveStatus, statusLabel, statusTone, type BudgetStatus } from "@/lib/budget-status";
import { formatMoney, formatNumber, unitShort } from "@/lib/calc";

export type BudgetRow = {
  id: string;
  number: number;
  status: BudgetStatus;
  expiresAt: Date | null;
  totalCents: number;
  serviceName: string;
  quantity: string | number;
  serviceUnit: string;
  unknownQuantity: boolean;
  /** Vários serviços: a metragem de cada um fica no orçamento, não na lista. */
  serviceCount?: number;
  createdAt: Date;
  clientName: string;
  ownerName: string | null;
  source: string;
  viewedAt?: Date | null;
};

export function BudgetTable({ rows, showOwner = true }: { rows: BudgetRow[]; showOwner?: boolean }) {
  return (
    <>
      {/* Celular: cartões */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {rows.map((r) => {
          const st = effectiveStatus(r);
          return (
            <li key={r.id}>
              <Link href={`/app/orcamentos/${r.id}`} className="block px-4 py-3 active:bg-slate-50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{r.clientName}</div>
                    <div className="truncate text-xs text-slate-500">
                      #{r.number} · {r.serviceName || "Sem serviço"}
                      {!r.unknownQuantity && (r.serviceCount ?? 1) === 1 && Number(r.quantity) > 0 ? ` · ${formatNumber(Number(r.quantity))} ${unitShort(r.serviceUnit)}` : ""}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-semibold tabular-nums">{r.totalCents ? formatMoney(r.totalCents) : "—"}</div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <Badge tone={statusTone(st)}>{statusLabel(st)}</Badge>
                  <span className="text-xs text-slate-400">
                    {st === "SENT" ? (r.viewedAt ? "✓ cliente abriu · " : "não abriu · ") : ""}
                    {formatDate(r.createdAt)}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {/* Computador: tabela */}
    <div className="hidden overflow-x-auto sm:block">
      <table className="table-base">
        <thead>
          <tr>
            <th>Nº</th>
            <th>Cliente</th>
            <th className="hidden md:table-cell">Serviço</th>
            {showOwner && <th className="hidden lg:table-cell">Responsável</th>}
            <th>Status</th>
            <th className="text-right">Total</th>
            <th className="hidden sm:table-cell">Criado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const st = effectiveStatus(r);
            return (
              <ClickableRow key={r.id} href={`/app/orcamentos/${r.id}`} className="hover:bg-slate-50">
                <td className="font-mono text-xs text-slate-500">
                  <Link href={`/app/orcamentos/${r.id}`} className="hover:text-brand">
                    #{r.number}
                  </Link>
                </td>
                <td>
                  <Link href={`/app/orcamentos/${r.id}`} className="font-medium text-slate-900 hover:text-brand">
                    {r.clientName}
                  </Link>
                  {r.source === "site" && <span className="ml-2 text-xs text-violet-600">via site</span>}
                </td>
                <td className="hidden text-slate-600 md:table-cell">
                  {r.serviceName || "—"}
                  {!r.unknownQuantity && (r.serviceCount ?? 1) === 1 && Number(r.quantity) > 0 && (
                    <span className="text-slate-400">
                      {" "}
                      · {formatNumber(Number(r.quantity))} {unitShort(r.serviceUnit)}
                    </span>
                  )}
                </td>
                {showOwner && <td className="hidden text-slate-600 lg:table-cell">{r.ownerName ?? "—"}</td>}
                <td>
                  <Badge tone={statusTone(st)}>{statusLabel(st)}</Badge>
                  {st === "SENT" && <div className="mt-0.5 text-[11px] text-slate-500">{r.viewedAt ? "✓ cliente abriu" : "ainda não abriu"}</div>}
                </td>
                <td className="text-right font-medium tabular-nums">{r.totalCents ? formatMoney(r.totalCents) : "—"}</td>
                <td className="hidden text-slate-500 sm:table-cell">{formatDate(r.createdAt)}</td>
              </ClickableRow>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}
