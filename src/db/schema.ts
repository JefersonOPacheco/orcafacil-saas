import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
  customType,
  doublePrecision,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const companyRef = () =>
  uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" });

/* ------------------------------------------------------------------ */
/* Plataforma: usuários, empresas, vínculos e sessões                  */
/* ------------------------------------------------------------------ */

export const memberRole = pgEnum("member_role", ["OWNER", "MANAGER", "COLLABORATOR"]);
export const companyStatus = pgEnum("company_status", ["ACTIVE", "SUSPENDED"]);

export const users = pgTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    active: boolean("active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const companies = pgTable(
  "companies",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    status: companyStatus("status").notNull().default("ACTIVE"),
    /** Plano contratado (ver src/lib/plans.ts). Empresas antigas ficam no Profissional. */
    plan: text("plan").$type<"ESSENCIAL" | "PROFISSIONAL" | "EMPRESA">().notNull().default("PROFISSIONAL"),
    /** Usuários extras contratados à parte (pacotes), além do limite do plano. */
    extraUsers: integer("extra_users").notNull().default(0),
    /** Site público da empresa contratado (opcional). Sem ele: só o sistema; logo e contato continuam nas propostas. */
    siteEnabled: boolean("site_enabled").notNull().default(true),
    /** Cobrança manual enquanto não há integração de pagamento. */
    paidUntil: text("paid_until"),
    billingNote: text("billing_note").notNull().default(""),
    /** Domínio próprio (opcional, para uso futuro). */
    customDomain: text("custom_domain"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("companies_slug_uq").on(t.slug), uniqueIndex("companies_domain_uq").on(t.customDomain)],
);

/** Departamentos da empresa (RH, Financeiro, Obras...). Só organização — não muda permissões. */
export const departments = pgTable(
  "departments",
  {
    id: id(),
    companyId: companyRef(),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("departments_company_idx").on(t.companyId), uniqueIndex("departments_company_name_uq").on(t.companyId, sql`lower(${t.name})`)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: companyRef(),
    role: memberRole("role").notNull(),
    /** Gestor responsável (somente para colaboradores). */
    managerUserId: uuid("manager_user_id").references(() => users.id, { onDelete: "set null" }),
    departmentId: uuid("department_id").references(() => departments.id, { onDelete: "set null" }),
    /** Matrícula do funcionário — única dentro da empresa. */
    employeeCode: text("employee_code"),
    jobTitle: text("job_title").notNull().default(""),
    /** Data de admissão (AAAA-MM-DD). */
    startDate: text("start_date"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("memberships_user_company_uq").on(t.userId, t.companyId),
    index("memberships_company_idx").on(t.companyId),
    uniqueIndex("memberships_company_code_uq").on(t.companyId, t.employeeCode),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 do token guardado no cookie — o token em si nunca vai para o banco. */
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Pedidos de "esqueci minha senha": só o hash do token fica no banco; vale 1 hora e uma vez. */
export const passwordResets = pgTable(
  "password_resets",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/* ------------------------------------------------------------------ */
/* Personalização da empresa                                           */
/* ------------------------------------------------------------------ */

export const companySettings = pgTable("company_settings", {
  companyId: uuid("company_id")
    .primaryKey()
    .references(() => companies.id, { onDelete: "cascade" }),
  /** Cores, fonte e estilo (validado por zod em src/lib/site-schema.ts). */
  theme: jsonb("theme").notNull().default({}),
  /** Textos e seções do site público. */
  content: jsonb("content").notNull().default({}),
  /** Regras de negócio (validade, desconto máximo, etc.). */
  business: jsonb("business").notNull().default({}),
  logoAssetId: uuid("logo_asset_id"),
  faviconAssetId: uuid("favicon_asset_id"),
  heroAssetId: uuid("hero_asset_id"),
  aboutAssetId: uuid("about_asset_id"),
  updatedAt: updatedAt(),
});

export const assets = pgTable(
  "assets",
  {
    id: id(),
    companyId: companyRef(),
    mime: text("mime").notNull(),
    data: bytea("data").notNull(),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("assets_company_idx").on(t.companyId)],
);

export const portfolioItems = pgTable(
  "portfolio_items",
  {
    id: id(),
    companyId: companyRef(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default(""),
    assetId: uuid("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("portfolio_company_idx").on(t.companyId)],
);

/* ------------------------------------------------------------------ */
/* Catálogo: serviços (fonte única de preço), etapas, materiais, kits  */
/* ------------------------------------------------------------------ */

export const services = pgTable(
  "services",
  {
    id: id(),
    companyId: companyRef(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Unidade de cobrança. Hoje: m2, m (linear) ou un. */
    unit: text("unit").notNull().default("m2"),
    /** Preço do serviço (mão de obra) por unidade, em centavos. Mesma fonte para o site e os orçamentos. */
    priceCents: integer("price_cents").notNull(),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    imageAssetId: uuid("image_asset_id").references(() => assets.id, { onDelete: "set null" }),
    showOnSite: boolean("show_on_site").notNull().default(true),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("services_company_idx").on(t.companyId)],
);

export const serviceStages = pgTable(
  "service_stages",
  {
    id: id(),
    companyId: companyRef(),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Etapa já feita antes do fechamento (ex.: medição) — a obra nasce com ela concluída. */
    doneOnAccept: boolean("done_on_accept").notNull().default(false),
  },
  (t) => [index("service_stages_service_idx").on(t.serviceId)],
);

export const materials = pgTable(
  "materials",
  {
    id: id(),
    companyId: companyRef(),
    /** Código do material (SKU) — único na empresa; é por ele que a planilha atualiza. */
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull().default("Geral"),
    /** Unidade base de consumo: un, m, m2, kg, l. */
    baseUnit: text("base_unit").notNull().default("un"),
    /** Quanto da unidade base vem em uma embalagem de compra (ex.: 500 parafusos, 2,16 m² de placa). */
    packageSize: numeric("package_size", { precision: 12, scale: 3 }).notNull().default("1"),
    /** Como a embalagem aparece na proposta (ex.: "Pacote c/ 500"). */
    packageLabel: text("package_label").notNull().default("un"),
    /** Preço de uma embalagem em centavos. */
    priceCents: integer("price_cents").notNull(),
    /** Quando o preço foi conferido/atualizado pela última vez (aviso de preço antigo). */
    priceUpdatedAt: timestamp("price_updated_at", { withTimezone: true }).notNull().defaultNow(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("materials_company_idx").on(t.companyId), uniqueIndex("materials_company_sku_uq").on(t.companyId, sql`lower(${t.sku})`)],
);

export const kits = pgTable(
  "kits",
  {
    id: id(),
    companyId: companyRef(),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("kits_company_idx").on(t.companyId)],
);

export const kitItems = pgTable(
  "kit_items",
  {
    id: id(),
    companyId: companyRef(),
    kitId: uuid("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    /** Consumo da unidade base do material por m² (ou unidade) de serviço. */
    consumptionPerUnit: numeric("consumption_per_unit", { precision: 12, scale: 4 }).notNull(),
    /** Perda/sobra em %. */
    wastePercent: numeric("waste_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  },
  (t) => [index("kit_items_kit_idx").on(t.kitId)],
);

/* ------------------------------------------------------------------ */
/* Clientes, orçamentos e obras                                        */
/* ------------------------------------------------------------------ */

export const clients = pgTable(
  "clients",
  {
    id: id(),
    companyId: companyRef(),
    name: text("name").notNull(),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    document: text("document").notNull().default(""),
    address: jsonb("address").$type<Address>().notNull().default({}),
    notes: text("notes").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("clients_company_idx").on(t.companyId)],
);

export type Address = {
  zip?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
};

/** Prazo e condições do local — combinados antes de enviar a proposta e copiados para a obra. */
function scheduleColumns() {
  return {
    startDate: text("start_date"),
    endDate: text("end_date"),
    /** Dias da semana em que a equipe trabalha (0 = domingo ... 6 = sábado). */
    workDays: jsonb("work_days").$type<number[]>().notNull().default([1, 2, 3, 4, 5]),
    workStart: text("work_start").notNull().default("08:00"),
    workEnd: text("work_end").notNull().default("17:00"),
    siteType: text("site_type").notNull().default(""),
    siteNotes: text("site_notes").notNull().default(""),
  };
}

export const budgetStatus = pgEnum("budget_status", [
  "REQUEST", // pedido vindo do site, ainda sem proposta
  "DRAFT", // rascunho
  "PENDING_APPROVAL", // colaborador enviou para o gestor
  "APPROVED", // aprovado internamente, pronto para enviar
  "SENT", // enviado ao cliente (link de assinatura ativo)
  "ACCEPTED", // cliente assinou
  "DECLINED", // cliente recusou
  "REJECTED", // gestor devolveu/recusou internamente
  "CANCELLED",
]);

export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    companyId: companyRef(),
    number: integer("number").notNull(),
    status: budgetStatus("status").notNull().default("DRAFT"),
    source: text("source").notNull().default("internal"),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    /** Responsável atual (quem está elaborando). */
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    serviceName: text("service_name").notNull().default(""),
    serviceUnit: text("service_unit").notNull().default("m2"),
    /** Preço por unidade copiado do catálogo no momento do cálculo. */
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    unknownQuantity: boolean("unknown_quantity").notNull().default(false),
    serviceCents: integer("service_cents").notNull().default(0),
    /** Quantos serviços o orçamento tem (a lista fica em budget_services; os campos acima resumem o primeiro). */
    serviceCount: integer("service_count").notNull().default(1),
    materialsCents: integer("materials_cents").notNull().default(0),
    /** INCLUDED: a empresa fornece o material (entra no total). CLIENT: o cliente compra; a lista vai à parte, fora do total. */
    materialsMode: text("materials_mode").$type<"INCLUDED" | "CLIENT">().notNull().default("INCLUDED"),
    /** Na lista de compra do cliente, mostrar o preço estimado de cada material. */
    materialsShowPrices: boolean("materials_show_prices").notNull().default(true),
    /** Margem (%) aplicada sobre o custo dos materiais quando a empresa fornece. */
    materialsMarkupPercent: numeric("materials_markup_percent", { precision: 6, scale: 2 }).notNull().default("0"),
    /** Frete dos materiais (entra no total quando a empresa fornece o material). */
    freightCents: integer("freight_cents").notNull().default(0),
    freightKm: numeric("freight_km", { precision: 10, scale: 1 }),
    /** Endereço de saída do material (padrão: o da empresa). */
    freightOrigin: jsonb("freight_origin").$type<{ zip?: string; number?: string }>().notNull().default({}),
    ...scheduleColumns(),
    extraCents: integer("extra_cents").notNull().default(0),
    extraLabel: text("extra_label").notNull().default("Custos adicionais"),
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2 }).notNull().default("0"),
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    validityDays: integer("validity_days").notNull().default(15),
    notes: text("notes").notNull().default(""),
    /** Texto enviado pelo cliente no formulário do site. */
    requestMessage: text("request_message").notNull().default(""),
    address: jsonb("address").$type<Address>().notNull().default({}),
    reviewNote: text("review_note").notNull().default(""),
    approvedById: uuid("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    sentById: uuid("sent_by_id").references(() => users.id, { onDelete: "set null" }),
    sentByName: text("sent_by_name"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** SHA-256 do token do link público. */
    publicTokenHash: text("public_token_hash"),
    clientSignatureName: text("client_signature_name"),
    clientSignatureImage: text("client_signature_image"),
    clientSignatureDocument: text("client_signature_document"),
    clientSignedAt: timestamp("client_signed_at", { withTimezone: true }),
    clientSignatureIp: text("client_signature_ip"),
    clientSignatureUserAgent: text("client_signature_user_agent"),
    /** Hash do conteúdo da proposta no momento do envio — prova de que não mudou depois. */
    contentHash: text("content_hash"),
    declineReason: text("decline_reason"),
    /** Quando o cliente abriu o link da proposta pela primeira/última vez. */
    viewedAt: timestamp("viewed_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("budgets_company_number_uq").on(t.companyId, t.number),
    uniqueIndex("budgets_token_uq").on(t.publicTokenHash),
    index("budgets_company_status_idx").on(t.companyId, t.status),
    index("budgets_company_created_idx").on(t.companyId, t.createdAt),
  ],
);

/** Serviços do orçamento (ex.: parede + forro + sanca), cada um com a sua quantidade. */
export const budgetServices = pgTable(
  "budget_services",
  {
    id: id(),
    companyId: companyRef(),
    budgetId: uuid("budget_id")
      .notNull()
      .references(() => budgets.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unit: text("unit").notNull().default("m2"),
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    totalCents: integer("total_cents").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("budget_services_budget_idx").on(t.budgetId)],
);

export const budgetItems = pgTable(
  "budget_items",
  {
    id: id(),
    companyId: companyRef(),
    budgetId: uuid("budget_id")
      .notNull()
      .references(() => budgets.id, { onDelete: "cascade" }),
    materialId: uuid("material_id").references(() => materials.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unitLabel: text("unit_label").notNull().default("un"),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    /** Custo unitário (antes da margem). Nulo em orçamentos antigos = igual ao preço. */
    costCents: integer("cost_cents"),
    totalCents: integer("total_cents").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("budget_items_budget_idx").on(t.budgetId)],
);

export const budgetEvents = pgTable(
  "budget_events",
  {
    id: id(),
    companyId: companyRef(),
    budgetId: uuid("budget_id")
      .notNull()
      .references(() => budgets.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull().default(""),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("budget_events_budget_idx").on(t.budgetId)],
);

export const projectStatus = pgEnum("project_status", ["IN_PROGRESS", "PAUSED", "DONE", "CANCELLED"]);

export const projects = pgTable(
  "projects",
  {
    id: id(),
    companyId: companyRef(),
    budgetId: uuid("budget_id").references(() => budgets.id, { onDelete: "set null" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    status: projectStatus("status").notNull().default("IN_PROGRESS"),
    responsibleId: uuid("responsible_id").references(() => users.id, { onDelete: "set null" }),
    startDate: text("start_date"),
    endDate: text("end_date"),
    notes: text("notes").notNull().default(""),
    cancelReason: text("cancel_reason"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledById: uuid("cancelled_by_id").references(() => users.id, { onDelete: "set null" }),
    workDays: scheduleColumns().workDays,
    workStart: scheduleColumns().workStart,
    workEnd: scheduleColumns().workEnd,
    siteType: scheduleColumns().siteType,
    siteNotes: scheduleColumns().siteNotes,
    /** Obra pausada: quando e por quê (o motivo é interno, o cliente não vê). */
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    pauseReason: text("pause_reason"),
    /** Quando a obra foi marcada como concluída — o link de acompanhamento expira contando daqui. */
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** Token do link de acompanhamento do cliente (/acompanhar/<token>). Só leitura; pode ser trocado. */
    trackToken: text("track_token"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("projects_company_idx").on(t.companyId), uniqueIndex("projects_budget_uq").on(t.budgetId), uniqueIndex("projects_track_token_uq").on(t.trackToken)],
);

export const projectStages = pgTable(
  "project_stages",
  {
    id: id(),
    companyId: companyRef(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    done: boolean("done").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
  },
  (t) => [index("project_stages_project_idx").on(t.projectId)],
);

/** Fotos da obra. Ficam guardadas na plataforma (WebP comprimido + miniatura), mesmo depois que o link expira. */
export const projectPhotos = pgTable(
  "project_photos",
  {
    id: id(),
    companyId: companyRef(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    stageId: uuid("stage_id").references(() => projectStages.id, { onDelete: "set null" }),
    caption: text("caption").notNull().default(""),
    mime: text("mime").notNull().default("image/webp"),
    data: bytea("data").notNull(),
    thumb: bytea("thumb").notNull(),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes").notNull(),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("project_photos_project_idx").on(t.projectId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull().default(""),
    entityId: text("entity_id").notNull().default(""),
    meta: jsonb("meta").notNull().default({}),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_company_idx").on(t.companyId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Vitrine da plataforma (página de vendas) e interessados             */
/* ------------------------------------------------------------------ */

/** Configuração única da página de vendas (id sempre 1). */
export const platformSettings = pgTable("platform_settings", {
  id: integer("id").primaryKey().default(1),
  data: jsonb("data").notNull().default({}),
  /** Logo da plataforma (PNG), usado no login, no app instalado e na página de vendas. */
  logo: bytea("logo"),
  updatedAt: updatedAt(),
});

export const platformLeads = pgTable(
  "platform_leads",
  {
    id: id(),
    name: text("name").notNull(),
    company: text("company").notNull().default(""),
    phone: text("phone").notNull(),
    email: text("email").notNull().default(""),
    city: text("city").notNull().default(""),
    teamSize: text("team_size").notNull().default(""),
    message: text("message").notNull().default(""),
    /** NEW, CONTACTED, CLIENT, LOST */
    status: text("status").notNull().default("NEW"),
    notes: text("notes").notNull().default(""),
    ip: text("ip"),
    /** Programa de indicação: empresa cliente que indicou este interessado (link /?indicacao=<slug>). */
    referredByCompanyId: uuid("referred_by_company_id").references(() => companies.id, { onDelete: "set null" }),
    /** Quando o dono da plataforma deu o mês grátis para quem indicou. */
    referralRewardedAt: timestamp("referral_rewarded_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("platform_leads_created_idx").on(t.createdAt), index("platform_leads_ref_idx").on(t.referredByCompanyId)],
);


/** Cache de endereços já localizados (CEP + número), para não repetir consultas externas. */
export const geoCache = pgTable("geo_cache", {
  key: text("key").primaryKey(),
  lat: doublePrecision("lat").notNull(),
  lon: doublePrecision("lon").notNull(),
  label: text("label").notNull().default(""),
  precision: text("precision").notNull().default("endereco"),
  createdAt: createdAt(),
});


/* ------------------------------------------------------------------ */
/* Suporte: chamados das empresas para a plataforma                    */
/* ------------------------------------------------------------------ */

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: id(),
    /** Número sequencial da plataforma (#123), para falar do chamado. */
    number: integer("number").notNull(),
    companyId: companyRef(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    category: text("category").$type<"ERRO" | "DUVIDA" | "SUGESTAO" | "FINANCEIRO">().notNull().default("ERRO"),
    subject: text("subject").notNull(),
    status: text("status").$type<"ABERTO" | "EM_ANDAMENTO" | "RESOLVIDO">().notNull().default("ABERTO"),
    /** Quem precisa ler: a empresa ou a plataforma. */
    unreadByCompany: boolean("unread_by_company").notNull().default(false),
    unreadByPlatform: boolean("unread_by_platform").notNull().default(true),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("support_tickets_number_uq").on(t.number), index("support_tickets_company_idx").on(t.companyId)],
);

export const supportMessages = pgTable(
  "support_messages",
  {
    id: id(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull().default(""),
    fromPlatform: boolean("from_platform").notNull().default(false),
    body: text("body").notNull(),
    /** Print da tela (opcional), em WebP. */
    image: bytea("image"),
    /** Tela em que a pessoa estava e navegador, para achar o problema. */
    context: text("context").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("support_messages_ticket_idx").on(t.ticketId)],
);

/** Correções de dados já aplicadas (scripts/migrate.mjs roda cada uma uma vez só). */
export const dataFixes = pgTable("data_fixes", {
  name: text("name").primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});
