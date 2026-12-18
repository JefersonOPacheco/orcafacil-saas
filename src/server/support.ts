import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, rateLimit, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { appUrl, brandedEmail, emailConfigured, sendEmail } from "./email";

/**
 * Chamados de suporte: a empresa relata uma falha, dúvida ou sugestão e conversa
 * com o dono da plataforma. Cada lado vê o que ainda não leu.
 */

const t = schema.supportTickets;
const m = schema.supportMessages;

export const CATEGORIES = {
  ERRO: "Algo não funciona",
  DUVIDA: "Dúvida de uso",
  SUGESTAO: "Sugestão de melhoria",
  FINANCEIRO: "Plano e cobrança",
} as const;
export const TICKET_STATUS = {
  ABERTO: { label: "Aberto", tone: "amber" as const },
  EM_ANDAMENTO: { label: "Em andamento", tone: "blue" as const },
  RESOLVIDO: { label: "Resolvido", tone: "green" as const },
};

const MAX_IMAGE = 4 * 1024 * 1024;

async function toWebp(file: File | null | undefined) {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > MAX_IMAGE) throw new ActionError("Imagem muito grande (máx. 4 MB).");
  try {
    return await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();
  } catch {
    throw new ActionError("Não foi possível ler a imagem. Envie um print em PNG ou JPG.");
  }
}

/** Colaborador vê só os chamados dele; gestor e administrador veem os da empresa. */
function scope(ctx: CompanyCtx) {
  return ctx.role === "COLLABORATOR" ? and(eq(t.companyId, ctx.companyId), eq(t.userId, ctx.userId))! : eq(t.companyId, ctx.companyId);
}

export async function unreadForCompany(companyId: string) {
  const [r] = await db.select({ n: count() }).from(t).where(and(eq(t.companyId, companyId), eq(t.unreadByCompany, true)));
  return Number(r?.n ?? 0);
}

export async function unreadForPlatform() {
  const [r] = await db.select({ n: count() }).from(t).where(eq(t.unreadByPlatform, true));
  return Number(r?.n ?? 0);
}

export async function listCompanyTickets(ctx: CompanyCtx) {
  return db
    .select({ id: t.id, number: t.number, category: t.category, subject: t.subject, status: t.status, unread: t.unreadByCompany, lastMessageAt: t.lastMessageAt, author: schema.users.name })
    .from(t)
    .leftJoin(schema.users, eq(schema.users.id, t.userId))
    .where(scope(ctx))
    .orderBy(desc(t.lastMessageAt));
}

async function messagesOf(ticketId: string) {
  return db
    .select({ id: m.id, authorName: m.authorName, fromPlatform: m.fromPlatform, body: m.body, hasImage: sql<boolean>`${m.image} is not null`, context: m.context, createdAt: m.createdAt })
    .from(m)
    .where(eq(m.ticketId, ticketId))
    .orderBy(asc(m.createdAt));
}

export async function getCompanyTicket(ctx: CompanyCtx, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [row] = await db.select().from(t).where(and(scope(ctx), eq(t.id, id)));
  if (!row) return null;
  if (row.unreadByCompany) await db.update(t).set({ unreadByCompany: false }).where(eq(t.id, id));
  return { ...row, messages: await messagesOf(id) };
}

const newSchema = z.object({
  category: z.enum(["ERRO", "DUVIDA", "SUGESTAO", "FINANCEIRO"]),
  subject: z.string().trim().min(4, "Escreva um título curto (ex.: Não consigo enviar a proposta)").max(120),
  body: z.string().trim().min(10, "Conte com um pouco mais de detalhe o que aconteceu").max(5000),
  context: z.string().trim().max(500).default(""),
});

export async function createTicket(ctx: CompanyCtx, raw: unknown, file?: File | null) {
  const input = newSchema.parse(raw);
  if (!(await rateLimit(`ticket:${ctx.userId}`, 10, 3600))) throw new ActionError("Muitos chamados seguidos. Tente de novo mais tarde.");
  const image = await toWebp(file);
  const id = await db.transaction(async (tx) => {
    // Numeração única da plataforma, sem corrida entre dois chamados ao mesmo tempo.
    await tx.execute(sql`select pg_advisory_xact_lock(778899)`);
    const [{ n }] = await tx.select({ n: sql<number>`coalesce(max(${t.number}), 0)::int + 1` }).from(t);
    const [row] = await tx
      .insert(t)
      .values({ number: Number(n), companyId: ctx.companyId, userId: ctx.userId, category: input.category, subject: input.subject, unreadByPlatform: true })
      .returning({ id: t.id });
    await tx.insert(m).values({ ticketId: row.id, userId: ctx.userId, authorName: ctx.user.name, body: input.body, image, context: input.context });
    return row.id;
  });
  await audit(ctx, "support.create", "ticket", id);
  return { id };
}

const replySchema = z.object({ body: z.string().trim().min(1, "Escreva a mensagem").max(5000), context: z.string().trim().max(500).default("") });

export async function replyAsCompany(ctx: CompanyCtx, ticketId: string, raw: unknown, file?: File | null) {
  const input = replySchema.parse(raw);
  const [row] = await db.select().from(t).where(and(scope(ctx), eq(t.id, ticketId)));
  if (!row) throw new ActionError("Chamado não encontrado.");
  const image = await toWebp(file);
  await db.transaction(async (tx) => {
    await tx.insert(m).values({ ticketId, userId: ctx.userId, authorName: ctx.user.name, body: input.body, image, context: input.context });
    // Resposta em chamado resolvido reabre.
    await tx.update(t).set({ unreadByPlatform: true, lastMessageAt: new Date(), status: row.status === "RESOLVIDO" ? "ABERTO" : row.status }).where(eq(t.id, ticketId));
  });
}

export async function closeAsCompany(ctx: CompanyCtx, ticketId: string) {
  const r = await db.update(t).set({ status: "RESOLVIDO" }).where(and(scope(ctx), eq(t.id, ticketId))).returning({ id: t.id });
  if (!r.length) throw new ActionError("Chamado não encontrado.");
}

/* ------------------------------ plataforma ------------------------------ */

export async function listAllTickets(status?: string) {
  const conds = status && status in TICKET_STATUS ? [eq(t.status, status as "ABERTO")] : [];
  return db
    .select({
      id: t.id,
      number: t.number,
      category: t.category,
      subject: t.subject,
      status: t.status,
      unread: t.unreadByPlatform,
      lastMessageAt: t.lastMessageAt,
      companyName: schema.companies.name,
      author: schema.users.name,
    })
    .from(t)
    .innerJoin(schema.companies, eq(schema.companies.id, t.companyId))
    .leftJoin(schema.users, eq(schema.users.id, t.userId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(t.unreadByPlatform), desc(t.lastMessageAt));
}

export async function getPlatformTicket(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [row] = await db
    .select({ ticket: t, companyName: schema.companies.name, companySlug: schema.companies.slug, plan: schema.companies.plan, author: schema.users.name, authorEmail: schema.users.email })
    .from(t)
    .innerJoin(schema.companies, eq(schema.companies.id, t.companyId))
    .leftJoin(schema.users, eq(schema.users.id, t.userId))
    .where(eq(t.id, id));
  if (!row) return null;
  if (row.ticket.unreadByPlatform) await db.update(t).set({ unreadByPlatform: false }).where(eq(t.id, id));
  return { ...row, messages: await messagesOf(id) };
}

const platformReply = z.object({
  body: z.string().trim().max(5000).default(""),
  status: z.enum(["ABERTO", "EM_ANDAMENTO", "RESOLVIDO"]),
});

export async function replyAsPlatform(admin: { userId: string; name: string }, ticketId: string, raw: unknown) {
  const input = platformReply.parse(raw);
  const [row] = await db.select().from(t).where(eq(t.id, ticketId));
  if (!row) throw new ActionError("Chamado não encontrado.");
  await db.transaction(async (tx) => {
    if (input.body) await tx.insert(m).values({ ticketId, userId: admin.userId, authorName: "Suporte", fromPlatform: true, body: input.body });
    await tx
      .update(t)
      .set({ status: input.status, ...(input.body ? { unreadByCompany: true, lastMessageAt: new Date() } : {}) })
      .where(eq(t.id, ticketId));
  });
  await audit({ userId: admin.userId, companyId: row.companyId }, "support.reply", "ticket", ticketId, { status: input.status });
  return { notify: !!input.body, ticket: row };
}

/** Imagem de uma mensagem: só para quem pode ver o chamado. */
export async function messageImage(messageId: string, viewer: { isPlatformAdmin: boolean; ctx?: CompanyCtx }) {
  if (!z.string().uuid().safeParse(messageId).success) return null;
  const [row] = await db
    .select({ image: m.image, companyId: t.companyId, userId: t.userId })
    .from(m)
    .innerJoin(t, eq(t.id, m.ticketId))
    .where(eq(m.id, messageId));
  if (!row?.image) return null;
  if (viewer.isPlatformAdmin) return row.image;
  const c = viewer.ctx;
  if (!c || c.companyId !== row.companyId) return null;
  if (c.role === "COLLABORATOR" && row.userId !== c.userId) return null;
  return row.image;
}

/* -------------------------------- avisos -------------------------------- */

export async function notifyNewTicket(ticketId: string) {
  if (!emailConfigured()) return;
  try {
    const [row] = await db
      .select({ number: t.number, subject: t.subject, category: t.category, company: schema.companies.name, author: schema.users.name })
      .from(t)
      .innerJoin(schema.companies, eq(schema.companies.id, t.companyId))
      .leftJoin(schema.users, eq(schema.users.id, t.userId))
      .where(eq(t.id, ticketId));
    const admins = await db.select({ email: schema.users.email }).from(schema.users).where(and(eq(schema.users.isPlatformAdmin, true), eq(schema.users.active, true)));
    if (!row || !admins.length) return;
    const url = `${await appUrl()}/plataforma/chamados/${ticketId}`;
    const { html, text } = brandedEmail({
      brand: { companyName: "OrçaFácil" },
      title: `Novo chamado #${row.number}`,
      intro: `${row.author ?? "Alguém"} da ${row.company} abriu um chamado.`,
      rows: [
        ["Assunto", row.subject],
        ["Tipo", CATEGORIES[row.category]],
      ],
      button: { label: "Abrir o chamado", url },
    });
    await Promise.all(admins.map((a) => sendEmail({ to: a.email, subject: `Chamado #${row.number} — ${row.company}: ${row.subject}`, html, text })));
  } catch (e) {
    console.error("[suporte] aviso de chamado", e);
  }
}

export async function notifyReply(ticketId: string) {
  if (!emailConfigured()) return;
  try {
    const [row] = await db
      .select({ number: t.number, subject: t.subject, status: t.status, email: schema.users.email, name: schema.users.name, company: schema.companies.name })
      .from(t)
      .innerJoin(schema.companies, eq(schema.companies.id, t.companyId))
      .innerJoin(schema.users, eq(schema.users.id, t.userId))
      .where(eq(t.id, ticketId));
    if (!row) return;
    const url = `${await appUrl()}/app/suporte/${ticketId}`;
    const { html, text } = brandedEmail({
      brand: { companyName: "Suporte OrçaFácil" },
      title: `Resposta no chamado #${row.number}`,
      intro: `Olá, ${row.name.split(" ")[0]}! Respondemos o seu chamado “${row.subject}”.`,
      rows: [["Situação", TICKET_STATUS[row.status].label]],
      button: { label: "Ver a resposta", url },
    });
    await sendEmail({ to: row.email, subject: `Chamado #${row.number}: temos uma resposta`, html, text });
  } catch (e) {
    console.error("[suporte] aviso de resposta", e);
  }
}
