import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CompanyCtx } from "./auth";
import { budgetScope } from "./budgets";
import { listProjects } from "./clients-projects";
import { listServices, materialRows } from "./catalog";
import { listTeam } from "./team";
import type { Cell, Column } from "./spreadsheet";
import { ROLE_LABEL, effectiveStatus, PROJECT_STATUS, statusLabel } from "@/lib/budget-status";
import { UNIT_LABELS } from "@/lib/calc";
import type { Role } from "@/lib/budget-status";
import { formatDocument, formatPhone } from "@/lib/br";

export type ExportKind = "clientes" | "orcamentos" | "obras" | "materiais" | "servicos" | "equipe";

export const EXPORTS: Record<ExportKind, { title: string; roles: Role[] }> = {
  clientes: { title: "Clientes", roles: ["OWNER", "MANAGER"] },
  orcamentos: { title: "Orçamentos", roles: ["OWNER", "MANAGER", "COLLABORATOR"] },
  obras: { title: "Obras", roles: ["OWNER", "MANAGER"] },
  materiais: { title: "Materiais", roles: ["OWNER"] },
  servicos: { title: "Serviços", roles: ["OWNER"] },
  equipe: { title: "Equipe", roles: ["OWNER"] },
};

const reais = (cents: number | null | undefined) => (cents == null ? null : cents / 100);
const day = (s: string | null | undefined) => (s ? new Date(`${s}T12:00:00-03:00`) : null);

export async function buildExport(ctx: CompanyCtx, kind: ExportKind): Promise<{ columns: Column[]; rows: Cell[][] }> {
  switch (kind) {
    case "clientes": {
      const rows = await db
        .select({
          c: schema.clients,
          budgets: sql<number>`(select count(*) from budgets b where b.client_id = "clients"."id")::int`,
          accepted: sql<number>`(select coalesce(sum(b.total_cents),0) from budgets b where b.client_id = "clients"."id" and b.status = 'ACCEPTED')::bigint`,
        })
        .from(schema.clients)
        .where(eq(schema.clients.companyId, ctx.companyId))
        .orderBy(asc(schema.clients.name));
      return {
        columns: [
          { header: "Nome", width: 30 },
          { header: "Telefone", width: 18 },
          { header: "E-mail", width: 30 },
          { header: "CPF/CNPJ", width: 20 },
          { header: "Rua", width: 30 },
          { header: "Número" },
          { header: "Complemento" },
          { header: "Bairro", width: 20 },
          { header: "Cidade", width: 20 },
          { header: "UF" },
          { header: "CEP" },
          { header: "Orçamentos", type: "number" },
          { header: "Total aceito", type: "money", width: 16 },
          { header: "Anotações", width: 40 },
          { header: "Cadastrado em", type: "date", width: 14 },
        ],
        rows: rows.map(({ c, budgets, accepted }) => [
          c.name, formatPhone(c.phone), c.email, formatDocument(c.document), c.address?.street, c.address?.number, c.address?.complement, c.address?.district,
          c.address?.city, c.address?.state, c.address?.zip, Number(budgets), reais(Number(accepted)), c.notes, c.createdAt,
        ]),
      };
    }
    case "orcamentos": {
      const b = schema.budgets;
      const rows = await db
        .select({
          b,
          client: schema.clients.name,
          phone: schema.clients.phone,
          owner: sql<string | null>`(select u.name from users u where u.id = coalesce(${b.assignedToId}, ${b.createdById}))`,
        })
        .from(b)
        .innerJoin(schema.clients, eq(schema.clients.id, b.clientId))
        .where(await budgetScope(ctx))
        .orderBy(desc(b.number));
      return {
        columns: [
          { header: "Nº", type: "number" },
          { header: "Situação", width: 24 },
          { header: "Cliente", width: 28 },
          { header: "Telefone", width: 16 },
          { header: "Serviço", width: 28 },
          { header: "Quantidade", type: "number" },
          { header: "Unidade" },
          { header: "Valor do serviço", type: "money", width: 16 },
          { header: "Materiais", type: "money", width: 14 },
          { header: "Material por conta de", width: 14 },
          { header: "Frete", type: "money", width: 12 },
          { header: "Adicionais", type: "money", width: 14 },
          { header: "Desconto", type: "money", width: 14 },
          { header: "Total", type: "money", width: 16 },
          { header: "Responsável", width: 22 },
          { header: "Origem" },
          { header: "Criado em", type: "datetime", width: 18 },
          { header: "Enviado em", type: "datetime", width: 18 },
          { header: "Válido até", type: "date", width: 14 },
          { header: "Assinado em", type: "datetime", width: 18 },
          { header: "Motivo da recusa", width: 30 },
          { header: "Início previsto", width: 14 },
          { header: "Término previsto", width: 14 },
        ],
        rows: rows.map(({ b: r, client, phone, owner }) => [
          r.number, statusLabel(effectiveStatus(r)), client, phone, r.serviceName, r.unknownQuantity || r.serviceCount > 1 ? null : Number(r.quantity),
          UNIT_LABELS[r.serviceUnit]?.short ?? r.serviceUnit, reais(r.serviceCents), reais(r.materialsCents), r.materialsMode === "CLIENT" ? "Cliente" : "Empresa", reais(r.freightCents), reais(r.extraCents),
          reais(r.discountCents), reais(r.totalCents), owner, r.source === "site" ? "Site" : "Interno", r.createdAt, r.sentAt, r.expiresAt,
          r.clientSignedAt, r.declineReason, r.startDate ?? "", r.endDate ?? "",
        ]),
      };
    }
    case "obras": {
      const rows = await listProjects(ctx);
      const extra = await db
        .select({ id: schema.projects.id, reason: schema.projects.cancelReason, cancelledAt: schema.projects.cancelledAt })
        .from(schema.projects)
        .where(eq(schema.projects.companyId, ctx.companyId));
      return {
        columns: [
          { header: "Obra", width: 36 },
          { header: "Cliente", width: 28 },
          { header: "Situação", width: 16 },
          { header: "Responsável", width: 22 },
          { header: "Início", type: "date", width: 12 },
          { header: "Previsão de término", type: "date", width: 14 },
          { header: "Etapas concluídas", type: "number" },
          { header: "Total de etapas", type: "number" },
          { header: "Progresso (%)", type: "number" },
          { header: "Cancelada em", type: "datetime", width: 18 },
          { header: "Justificativa do cancelamento", width: 40 },
          { header: "Criada em", type: "date", width: 12 },
        ],
        rows: rows.map((p) => {
          const x = extra.find((e) => e.id === p.id);
          return [
            p.name, p.clientName, PROJECT_STATUS[p.status].label, p.responsibleName, day(p.startDate), day(p.endDate), p.done, p.total,
            p.total ? Math.round((p.done / p.total) * 100) : 0, x?.cancelledAt ?? null, x?.reason ?? null, p.createdAt,
          ];
        }),
      };
    }
    case "materiais": {
      const { rows } = await materialRows(ctx.companyId);
      return {
        columns: [
          { header: "sku", width: 14 },
          { header: "nome", width: 40 },
          { header: "categoria", width: 16 },
          { header: "unidade_base" },
          { header: "qtd_por_embalagem", type: "number" },
          { header: "embalagem", width: 18 },
          { header: "preco", type: "money" },
          { header: "ativo" },
        ],
        rows,
      };
    }
    case "servicos": {
      const rows = await listServices(ctx.companyId);
      return {
        columns: [
          { header: "Serviço", width: 32 },
          { header: "Descrição", width: 40 },
          { header: "Cobrança por" },
          { header: "Preço", type: "money" },
          { header: "No site" },
          { header: "Ativo" },
        ],
        rows: rows.map((s) => [s.name, s.description, UNIT_LABELS[s.unit]?.short ?? s.unit, reais(s.priceCents), s.showOnSite ? "sim" : "não", s.active ? "sim" : "não"]),
      };
    }
    case "equipe": {
      const rows = await listTeam(ctx.companyId);
      return {
        columns: [
          { header: "Matrícula" },
          { header: "Nome", width: 28 },
          { header: "E-mail", width: 30 },
          { header: "Acesso", width: 14 },
          { header: "Departamento", width: 16 },
          { header: "Cargo", width: 20 },
          { header: "Gestor", width: 22 },
          { header: "Admissão", type: "date", width: 12 },
          { header: "Ativo" },
          { header: "Último acesso", type: "datetime", width: 18 },
        ],
        rows: rows.map((m) => [
          m.employeeCode, m.name, m.email, ROLE_LABEL[m.role], m.departmentName, m.jobTitle, m.managerName, day(m.startDate),
          m.active ? "sim" : "não", m.lastLogin,
        ]),
      };
    }
  }
}

