import Link from "next/link";
import { TEMPLATES } from "@/server/templates";
import { ClickableRow } from "@/components/clickable-row";
import { listCompanies } from "@/server/platform";
import {
  Badge,
  Card,
  Empty,
  PageHeader,
  Stat,
  formatDate,
} from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { createCompanyAction, enterCompanyAction } from "@/actions/platform";
import { planOf, userLimit } from "@/lib/plans";

export const metadata = { title: "Plataforma" };

export default async function PlatformPage() {
  const companies = await listCompanies();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Sao_Paulo",
  });
  const active = companies.filter((c) => c.status === "ACTIVE").length;
  const budgets = companies.reduce((s, c) => s + c.budgets, 0);
  return (
    <>
      <PageHeader
        title="Empresas clientes"
        subtitle="Cadastre empresas, acompanhe o uso e dê suporte."
      />
      <div className="mb-6 grid grid-cols-3 gap-4">
        <Stat label="Empresas" value={companies.length} />
        <Stat label="Ativas" value={active} tone="green" />
        <Stat label="Orçamentos criados" value={budgets} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Empresas" className="min-w-0 lg:col-span-2" padded={false}>
          {companies.length ? (
            <>
              {/* Celular: uma ficha por empresa */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {companies.map((c) => (
                  <li key={c.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/plataforma/${c.id}`}
                          className="font-semibold text-slate-900 hover:text-brand"
                        >
                          {c.name}
                        </Link>{" "}
                        {c.status === "SUSPENDED" && (
                          <Badge tone="red">Suspensa</Badge>
                        )}
                        <div className="truncate text-xs text-slate-500">
                          {c.owner ?? "—"}
                        </div>
                      </div>
                      {c.status === "ACTIVE" && (
                        <ActionButton
                          action={enterCompanyAction}
                          fields={{ id: c.id }}
                          className="btn-secondary btn-sm shrink-0"
                        >
                          Entrar
                        </ActionButton>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        {planOf(c.plan).label} ·{" "}
                        {c.siteEnabled ? "com site" : "só o sistema"}
                      </span>
                      <span>
                        {c.users}
                        {userLimit(c.plan, c.extraUsers) !== null &&
                          `/${userLimit(c.plan, c.extraUsers)}`}{" "}
                        usuários
                      </span>
                      <span>{c.budgets} orçamentos</span>
                      {c.paidUntil && (
                        <span
                          className={
                            c.paidUntil < today
                              ? "font-semibold text-red-600"
                              : "text-slate-500"
                          }
                        >
                          {c.paidUntil < today ? "vencido em " : "pago até "}
                          {c.paidUntil.split("-").reverse().join("/")}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex gap-3 text-xs">
                      <Link
                        href={`/plataforma/${c.id}`}
                        className="font-medium text-brand"
                      >
                        Ver detalhes
                      </Link>
                      {c.siteEnabled && (
                        <Link
                          href={`/${c.slug}`}
                          target="_blank"
                          className="font-medium text-slate-500"
                        >
                          Ver site ↗
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Empresa</th>
                      <th>Admin</th>
                      <th>Plano</th>
                      <th className="text-right">Usuários</th>
                      <th className="text-right">Orçamentos</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {companies.map((c) => (
                      <ClickableRow key={c.id} href={`/plataforma/${c.id}`} className="hover:bg-slate-50">
                        <td>
                          <Link
                            href={`/plataforma/${c.id}`}
                            className="font-medium hover:text-brand"
                          >
                            {c.name}
                          </Link>{" "}
                          {c.status === "SUSPENDED" && (
                            <Badge tone="red">Suspensa</Badge>
                          )}
                          <div className="text-xs text-slate-500">
                            /{c.slug} · desde {formatDate(c.createdAt)}
                          </div>
                        </td>
                        <td className="text-slate-600">{c.owner ?? "—"}</td>
                        <td className="text-sm">
                          {planOf(c.plan).label}
                          <div className="text-xs text-slate-400">
                            {c.siteEnabled ? "com site" : "só o sistema"}
                          </div>
                          {c.paidUntil && (
                            <div
                              className={`text-xs ${c.paidUntil < today ? "font-semibold text-red-600" : "text-slate-400"}`}
                            >
                              {c.paidUntil < today
                                ? "vencido em "
                                : "pago até "}
                              {c.paidUntil.split("-").reverse().join("/")}
                            </div>
                          )}
                        </td>
                        <td className="text-right tabular-nums">
                          {c.users}
                          {userLimit(c.plan, c.extraUsers) !== null && (
                            <span className="text-slate-400">
                              /{userLimit(c.plan, c.extraUsers)}
                            </span>
                          )}
                        </td>
                        <td className="text-right tabular-nums">
                          {c.budgets}
                          {c.lastBudget && (
                            <div className="text-xs text-slate-400">
                              último {formatDate(c.lastBudget)}
                            </div>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-2">
                            {c.siteEnabled && (
                              <Link
                                href={`/${c.slug}`}
                                target="_blank"
                                className="btn-ghost btn-sm"
                              >
                                Site
                              </Link>
                            )}
                            {c.status === "ACTIVE" && (
                              <ActionButton
                                action={enterCompanyAction}
                                fields={{ id: c.id }}
                                className="btn-secondary btn-sm"
                              >
                                Entrar
                              </ActionButton>
                            )}
                          </div>
                        </td>
                      </ClickableRow>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Empty
              title="Nenhuma empresa ainda"
              text="Cadastre a primeira empresa ao lado."
            />
          )}
        </Card>

        <Card title="Nova empresa">
          <ActionForm
            action={createCompanyAction}
            className="space-y-3"
            resetOnSuccess
            secret={{
              field: "password",
              label:
                "Empresa criada em /{slug}. Senha temporária do administrador:",
              fallback:
                "Empresa criada em /{slug}. O e-mail já tinha conta e foi vinculado como administrador.",
            }}
          >
            <label className="block">
              <span className="label">Nome da empresa</span>
              <input name="name" required className="input" />
            </label>
            <label className="block">
              <span className="label">Endereço da empresa</span>
              <div className="flex items-center gap-1 text-sm text-slate-500">
                /
                <input
                  name="slug"
                  className="input"
                  placeholder="gerado a partir do nome"
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                />
              </div>
            </label>
            <label className="block">
              <span className="label">Nome do responsável</span>
              <input name="ownerName" required className="input" />
            </label>
            <label className="block">
              <span className="label">E-mail do responsável (login)</span>
              <input
                name="ownerEmail"
                type="email"
                required
                className="input"
              />
            </label>
            <fieldset>
              <legend className="label">O que a empresa contratou?</legend>
              <div className="space-y-2">
                {(
                  [
                    [
                      "sistema",
                      "Só o sistema",
                      "Orçamentos, propostas com assinatura e obras. Logo e contato aparecem nas propostas.",
                    ],
                    [
                      "site",
                      "Sistema + site da empresa",
                      "Tudo acima, mais o site próprio com simulador de preço e pedido de orçamento direto no sistema.",
                    ],
                  ] as const
                ).map(([v, t, d]) => (
                  <label
                    key={v}
                    className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/5"
                  >
                    <input
                      type="radio"
                      name="usage"
                      value={v}
                      defaultChecked={v === "sistema"}
                      className="mt-0.5 h-4 w-4"
                    />
                    <span>
                      <span className="block font-medium text-slate-900">
                        {t}
                      </span>
                      <span className="text-xs text-slate-500">{d}</span>
                    </span>
                  </label>
                ))}
              </div>
              <span className="mt-1 block text-xs text-slate-500">
                Dá para ligar ou desligar o site depois, na página da empresa.
              </span>
            </fieldset>
            <fieldset>
              <legend className="label">Catálogo pronto (pode marcar mais de um)</legend>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {TEMPLATES.map((t) => (
                  <label key={t.key} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="areas" value={t.key} defaultChecked={t.key === "drywall"} />
                    {t.label}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">Nenhum marcado = empresa começa sem serviços. Dá para adicionar depois em Serviços e materiais.</p>
            </fieldset>
            <SubmitButton className="btn-primary w-full">
              Criar empresa
            </SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
