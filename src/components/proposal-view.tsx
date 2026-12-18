import type { CompanySettings } from "@/server/settings";
import type { BudgetDetails } from "@/server/budgets";
import { formatMoney, formatNumber, unitShort } from "@/lib/calc";
import { formatDate } from "./ui";
import { ShoppingListActions } from "./shopping-list-actions";
import { describeDays } from "@/lib/schedule";
import { formatDocument, formatPhone, onlyDigits } from "@/lib/br";

function docLabel(d: string) {
  const n = onlyDigits(d).length;
  return n === 11 ? "CPF" : n === 14 ? "CNPJ" : "Documento";
}

function addressLine(a: Record<string, string | undefined> | null | undefined) {
  if (!a) return "";
  const l1 = [a.street, a.number].filter(Boolean).join(", ");
  const l2 = [a.complement, a.district].filter(Boolean).join(" · ");
  const l3 = [a.city, a.state].filter(Boolean).join("/");
  return [l1, l2, l3, a.zip ? `CEP ${a.zip}` : ""].filter(Boolean).join(" — ");
}

/** A proposta como o cliente vê — mesma visão no painel, no link público e na impressão. */
export function ProposalView({ budget, settings, companyName }: { budget: BudgetDetails; settings: CompanySettings; companyName: string }) {
  const { business, content } = settings;
  const issued = budget.sentAt ?? budget.updatedAt;
  const expires = budget.expiresAt ?? new Date(new Date(issued).getTime() + budget.validityDays * 86400_000);
  const contact = content.contact;
  const addr = addressLine(budget.address as Record<string, string>);
  const clientBuys = budget.materialsMode === "CLIENT" && budget.items.length > 0;
  const tableItems = clientBuys ? [] : budget.items;
  const listText = clientBuys
    ? [
        `Lista de materiais — proposta nº ${budget.number} (${business.legalName || companyName})`,
        addr ? `Obra: ${addr}` : "",
        "",
        ...budget.items.map((i) => `• ${formatNumber(i.quantity)} × ${i.name} (${i.unitLabel})`),
      ]
        .filter((l, idx) => l !== "" || idx === 2)
        .join("\n")
    : "";

  return (
    <article className="print-card card overflow-hidden bg-white text-slate-800" style={{ ["--tw-ring-color" as string]: "transparent" }}>
      <header className="flex flex-col gap-6 border-b-4 border-brand px-5 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-8">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          {settings.logoAssetId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/assets/${settings.logoAssetId}`} alt={companyName} className="h-14 max-w-[200px] object-contain" />
          ) : (
            <div className="grid h-14 w-14 place-items-center rounded-xl bg-brand text-2xl font-bold text-brand-contrast">{companyName.charAt(0)}</div>
          )}
          <div className="min-w-0 break-words text-sm">
            <div className="text-base font-bold text-slate-900">{business.legalName || companyName}</div>
            {business.document && <div className="text-slate-500">{docLabel(business.document)} {formatDocument(business.document)}</div>}
            <div className="text-slate-500">{[formatPhone(contact.phone || contact.whatsapp), contact.email].filter(Boolean).join(" · ")}</div>
            {contact.address && <div className="text-slate-500">{contact.address}</div>}
          </div>
        </div>
        <div className="shrink-0 text-sm sm:text-right">
          <div className="text-xs font-semibold uppercase tracking-widest text-brand">Proposta comercial</div>
          <div className="text-2xl font-bold text-slate-900">Nº {budget.number}</div>
          <div className="text-slate-500">Emitida em {formatDate(issued)}</div>
          <div className="text-slate-500">Válida até {formatDate(expires)}</div>
        </div>
      </header>

      <div className="grid gap-6 px-5 py-6 sm:grid-cols-2 sm:px-8">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Cliente</div>
          <div className="mt-1 font-semibold text-slate-900">{budget.client?.name}</div>
          <div className="text-sm text-slate-600">{[formatPhone(budget.client?.phone), budget.client?.email].filter(Boolean).join(" · ")}</div>
          {budget.client?.document && <div className="text-sm text-slate-600">{docLabel(budget.client.document)}: {formatDocument(budget.client.document)}</div>}
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Local da obra</div>
          <div className="mt-1 text-sm text-slate-700">{addr || "A combinar"}</div>
        </div>
      </div>

      <div className="px-5 sm:px-8">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-2">Descrição</th>
              <th className="py-2 pr-2 text-right">Qtd</th>
              <th className="hidden py-2 pr-2 text-right sm:table-cell">Valor un.</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {budget.services.map((l, idx) => (
              <tr key={idx} className="border-b border-slate-100 bg-brand/5">
                <td className="py-3 pr-2">
                  <div className="font-semibold text-slate-900">{l.name || "Serviço"}</div>
                  <div className="text-xs text-slate-500">Mão de obra / execução do serviço</div>
                </td>
                <td className="whitespace-nowrap py-3 pr-2 text-right tabular-nums">
                  {formatNumber(l.quantity)} {unitShort(l.unit)}
                </td>
                <td className="hidden py-3 pr-2 text-right tabular-nums sm:table-cell">{formatMoney(l.unitPriceCents)}</td>
                <td className="py-3 text-right font-medium tabular-nums">{formatMoney(l.totalCents)}</td>
              </tr>
            ))}
            {tableItems.length > 0 && (
              <tr>
                <td colSpan={4} className="pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Materiais
                </td>
              </tr>
            )}
            {tableItems.map((i) => (
              <tr key={i.id} className="border-b border-slate-100">
                <td className="py-2 pr-2">
                  {i.name}
                  <span className="text-xs text-slate-400"> · {i.unitLabel}</span>
                </td>
                <td className="py-2 pr-2 text-right tabular-nums">{formatNumber(i.quantity)}</td>
                <td className="hidden py-2 pr-2 text-right tabular-nums sm:table-cell">{formatMoney(i.unitPriceCents)}</td>
                <td className="py-2 text-right tabular-nums">{formatMoney(i.totalCents)}</td>
              </tr>
            ))}
            {budget.freightCents > 0 && (
              <tr className="border-b border-slate-100">
                <td className="py-2 pr-2" colSpan={3}>
                  Frete dos materiais
                </td>
                <td className="py-2 text-right tabular-nums">{formatMoney(budget.freightCents)}</td>
              </tr>
            )}
            {budget.extraCents > 0 && (
              <tr className="border-b border-slate-100">
                <td className="py-2 pr-2" colSpan={3}>
                  {budget.extraLabel}
                </td>
                <td className="py-2 text-right tabular-nums">{formatMoney(budget.extraCents)}</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">{budget.services.length > 1 ? "Serviços" : "Serviço"}</span>
            <span className="tabular-nums">{formatMoney(budget.serviceCents)}</span>
          </div>
          {budget.materialsCents > 0 && !clientBuys && budget.materialsMode !== "CLIENT" && (
            <div className="flex justify-between">
              <span className="text-slate-500">Materiais</span>
              <span className="tabular-nums">{formatMoney(budget.materialsCents)}</span>
            </div>
          )}
          {budget.freightCents > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-500">Frete</span>
              <span className="tabular-nums">{formatMoney(budget.freightCents)}</span>
            </div>
          )}
          {budget.extraCents > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-500">{budget.extraLabel}</span>
              <span className="tabular-nums">{formatMoney(budget.extraCents)}</span>
            </div>
          )}
          {budget.discountCents > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Desconto ({formatNumber(budget.discountPercent)}%)</span>
              <span className="tabular-nums">− {formatMoney(budget.discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-lg font-bold text-slate-900">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(budget.totalCents)}</span>
          </div>
          {clientBuys && <p className="pt-1 text-right text-xs text-slate-500">Materiais por conta do cliente (lista abaixo).</p>}
        </div>

        {clientBuys && (
          <section className="mt-8 break-inside-avoid rounded-xl border-2 border-dashed border-slate-300 p-4 sm:p-5" aria-labelledby="lista-compra">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="lista-compra" className="text-base font-bold text-slate-900">
                Lista de materiais para comprar
              </h3>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Não incluso no valor</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Quantidades calculadas para a sua obra, já com a margem de perda. Compre antes do início para não atrasar o serviço.</p>
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-2">Material</th>
                  <th className="py-2 pr-2 text-right">Qtd</th>

                </tr>
              </thead>
              <tbody>
                {budget.items.map((i) => (
                  <tr key={i.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2">
                      {i.name}
                      <span className="text-xs text-slate-400"> · {i.unitLabel}</span>
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">{formatNumber(i.quantity)}</td>

                  </tr>
                ))}
              </tbody>
            </table>
            <ShoppingListActions text={listText} />
          </section>
        )}
      </div>

      {(budget.startDate || budget.endDate) && (
        <div className="mx-5 mt-6 break-inside-avoid rounded-xl bg-slate-50 p-4 text-sm sm:mx-8">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Prazo e execução</div>
          <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Início previsto</dt>
              <dd className="font-medium text-slate-900">{budget.startDate ? formatDate(budget.startDate + "T12:00:00") : "A combinar"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Término previsto</dt>
              <dd className="font-medium text-slate-900">{budget.endDate ? formatDate(budget.endDate + "T12:00:00") : "A combinar"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dias de trabalho</dt>
              <dd className="font-medium text-slate-900">{describeDays(budget.workDays)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Horário</dt>
              <dd className="font-medium text-slate-900">
                {budget.workStart} às {budget.workEnd}
              </dd>
            </div>
            {budget.siteType && (
              <div>
                <dt className="text-xs text-slate-500">Local</dt>
                <dd className="font-medium text-slate-900">{budget.siteType}</dd>
              </div>
            )}
          </dl>
          {budget.siteNotes && <p className="mt-2 whitespace-pre-line text-slate-600">{budget.siteNotes}</p>}
        </div>
      )}

      <div className="space-y-4 px-5 py-6 text-sm sm:px-8">
        {budget.notes && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Observações</div>
            <p className="mt-1 whitespace-pre-line text-slate-700">{budget.notes}</p>
          </div>
        )}
        {business.paymentTerms && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Condições de pagamento</div>
            <p className="mt-1 whitespace-pre-line text-slate-700">{business.paymentTerms}</p>
          </div>
        )}
        {business.proposalTerms && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Termos</div>
            <p className="mt-1 whitespace-pre-line text-xs text-slate-500">{business.proposalTerms}</p>
          </div>
        )}
      </div>

      <footer className="grid gap-8 border-t border-slate-100 px-5 py-6 sm:grid-cols-2 sm:px-8">
        <div className="text-sm">
          <div className="flex h-20 items-end border-b border-slate-300 pb-2 font-semibold text-slate-700">{budget.sentByName ?? ""}</div>
          <div className="mt-1 text-slate-500">{business.legalName || companyName}</div>
          {budget.sentAt && <div className="text-xs text-slate-400">Emitida por {budget.sentByName} em {formatDate(budget.sentAt, true)}</div>}
        </div>
        <div className="text-sm">
          <div className="flex h-20 items-end justify-center border-b border-slate-300 pb-1">
            {budget.clientSignatureImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={budget.clientSignatureImage} alt={`Assinatura de ${budget.clientSignatureName}`} className="max-h-16" />
            )}
          </div>
          <div className="mt-1 text-slate-500">{budget.clientSignatureName ?? budget.client?.name} (cliente)</div>
          {budget.clientSignedAt && (
            <div className="text-xs text-slate-400">
              Assinado eletronicamente em {formatDate(budget.clientSignedAt, true)}
              {budget.clientSignatureDocument ? ` · Doc. ${budget.clientSignatureDocument}` : ""} · IP {budget.clientSignatureIp}
            </div>
          )}
        </div>
      </footer>
      {budget.contentHash && budget.clientSignedAt && (
        <div className="border-t border-slate-100 px-8 py-3 font-mono text-[10px] text-slate-400">Código de verificação do documento: {budget.contentHash.slice(0, 32)}</div>
      )}
    </article>
  );
}
