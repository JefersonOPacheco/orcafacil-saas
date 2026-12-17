import Link from "next/link";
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
  createdAt: Date;
  clientName: string;
  ownerName: string | null;
  source: string;
};

export function BudgetTable({ rows, showOwner = true }: { rows: BudgetRow[]; showOwner?: boolean }) {
  return (
    <div className="overflow-x-auto">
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
              <tr key={r.id} className="hover:bg-slate-50">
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
                  {!r.unknownQuantity && Number(r.quantity) > 0 && (
                    <span className="text-slate-400">
                      {" "}
                      · {formatNumber(Number(r.quantity))} {unitShort(r.serviceUnit)}
                    </span>
                  )}
                </td>
                {showOwner && <td className="hidden text-slate-600 lg:table-cell">{r.ownerName ?? "—"}</td>}
                <td>
                  <Badge tone={statusTone(st)}>{statusLabel(st)}</Badge>
                </td>
                <td className="text-right font-medium tabular-nums">{r.totalCents ? formatMoney(r.totalCents) : "—"}</td>
                <td className="hidden text-slate-500 sm:table-cell">{formatDate(r.createdAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
