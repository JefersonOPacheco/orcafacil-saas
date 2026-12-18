import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl, brandedEmail, emailConfigured, sendEmail } from "./email";
import { getSettings } from "./settings";
import { sha256 } from "./crypto";
import { ActionError } from "./auth";
import { formatMoney, formatNumber, unitShort } from "@/lib/calc";
import { formatPhone } from "@/lib/br";
import { trackUrl } from "./tracking";
import { planOf } from "@/lib/plans";

/**
 * Avisos por e-mail. Todos são "melhor esforço": se o e-mail falhar,
 * a ação principal (salvar, assinar...) continua valendo.
 */

async function brandOf(companyId: string) {
  const [c] = await db.select({ name: schema.companies.name, slug: schema.companies.slug }).from(schema.companies).where(eq(schema.companies.id, companyId));
  const s = await getSettings(companyId);
  return { companyName: c?.name ?? "OrçaFácil", slug: c?.slug ?? "", color: s.theme.primary, replyTo: s.content.contact.email || undefined, settings: s };
}

async function budgetInfo(budgetId: string) {
  const [b] = await db
    .select({
      b: schema.budgets,
      clientName: schema.clients.name,
      clientEmail: schema.clients.email,
      clientPhone: schema.clients.phone,
    })
    .from(schema.budgets)
    .innerJoin(schema.clients, eq(schema.clients.id, schema.budgets.clientId))
    .where(eq(schema.budgets.id, budgetId));
  return b ?? null;
}

async function usersByIds(ids: (string | null | undefined)[]) {
  const clean = [...new Set(ids.filter((x): x is string => !!x))];
  if (!clean.length) return [];
  return db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .where(and(inArray(schema.users.id, clean), eq(schema.users.active, true)));
}

/** Administradores e gestores ativos da empresa. */
async function leaders(companyId: string, roles: ("OWNER" | "MANAGER")[] = ["OWNER", "MANAGER"]) {
  return db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .where(and(eq(schema.memberships.companyId, companyId), eq(schema.memberships.active, true), eq(schema.users.active, true), inArray(schema.memberships.role, roles)));
}

/** Quem aprova os orçamentos de uma pessoa: o gestor dela ou, se não tiver, os administradores. */
async function approversOf(companyId: string, userId: string) {
  const [m] = await db
    .select({ managerUserId: schema.memberships.managerUserId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.companyId, companyId), eq(schema.memberships.userId, userId)));
  if (m?.managerUserId) {
    const mg = await usersByIds([m.managerUserId]);
    if (mg.length) return mg;
  }
  return leaders(companyId, ["OWNER"]);
}

async function deliver(to: { email: string }[], subject: string, brand: Awaited<ReturnType<typeof brandOf>>, body: Parameters<typeof brandedEmail>[0], exceptUserId?: string, users?: { id: string; email: string }[]) {
  if (!emailConfigured()) return 0;
  const { html, text } = brandedEmail(body);
  const list = (users ?? (to as { id: string; email: string }[])).filter((u) => u.id !== exceptUserId && u.email);
  const unique = [...new Map(list.map((u) => [u.email.toLowerCase(), u])).values()];
  let sent = 0;
  for (const u of unique) {
    if (await sendEmail({ to: u.email, subject, html, text, fromName: brand.companyName, replyTo: brand.replyTo })) sent++;
  }
  return sent;
}

const budgetUrl = async (id: string) => `${await appUrl()}/app/orcamentos/${id}`;
const summaryRows = (b: NonNullable<Awaited<ReturnType<typeof budgetInfo>>>): [string, string][] => {
  const rows: [string, string][] = [["Cliente", b.clientName]];
  if (b.b.serviceName) rows.push(["Serviço", b.b.serviceName + (Number(b.b.quantity) > 0 && b.b.serviceCount === 1 ? ` · ${formatNumber(Number(b.b.quantity))} ${unitShort(b.b.serviceUnit)}` : "")]);
  if (b.b.totalCents) rows.push(["Total", formatMoney(b.b.totalCents)]);
  return rows;
};

/* ------------------------------ para a equipe ------------------------------ */

export async function notifyNewSiteRequest(companyId: string, budgetId: string) {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b) return;
    const people = await leaders(companyId);
    const rows: [string, string][] = [["Cliente", b.clientName], ["Telefone", formatPhone(b.clientPhone) || "—"]];
    if (b.clientEmail) rows.push(["E-mail", b.clientEmail]);
    if (b.b.serviceName) rows.push(["Serviço", b.b.serviceName]);
    rows.push(["Medida", b.b.unknownQuantity ? "Não sabe — precisa medir" : `${formatNumber(Number(b.b.quantity))} ${unitShort(b.b.serviceUnit)}`]);
    await deliver([], `Novo pedido de orçamento pelo site — ${b.clientName}`, brand, {
      brand,
      title: "Novo pedido pelo site",
      intro: b.b.requestMessage ? `Mensagem do cliente:\n“${b.b.requestMessage}”` : "Um cliente pediu orçamento pelo site.",
      rows,
      button: { label: "Montar a proposta", url: await budgetUrl(budgetId) },
      note: "Responder rápido aumenta muito a chance de fechar.",
    }, undefined, people);
  } catch (e) {
    console.error("[notify] pedido do site", e);
  }
}

export async function notifySubmitted(companyId: string, budgetId: string, byUserId: string, byName: string) {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b) return;
    const to = await approversOf(companyId, byUserId);
    await deliver([], `Orçamento nº ${b.b.number} aguardando sua aprovação`, brand, {
      brand,
      title: `Orçamento nº ${b.b.number} para aprovar`,
      intro: `${byName} enviou um orçamento para você revisar.`,
      rows: summaryRows(b),
      button: { label: "Revisar orçamento", url: await budgetUrl(budgetId) },
    }, byUserId, to);
  } catch (e) {
    console.error("[notify] enviado para aprovação", e);
  }
}

export async function notifyReviewed(companyId: string, budgetId: string, approved: boolean, reviewerId: string, reviewerName: string, note = "") {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b) return;
    const to = await usersByIds([b.b.assignedToId, b.b.createdById]);
    await deliver([], approved ? `Orçamento nº ${b.b.number} aprovado` : `Orçamento nº ${b.b.number} precisa de ajustes`, brand, {
      brand,
      title: approved ? `Orçamento nº ${b.b.number} aprovado` : `Ajustes no orçamento nº ${b.b.number}`,
      intro: approved ? `${reviewerName} aprovou o orçamento. Agora ele pode ser enviado ao cliente.` : `${reviewerName} pediu ajustes:\n“${note}”`,
      rows: summaryRows(b),
      button: { label: approved ? "Ver orçamento" : "Ajustar orçamento", url: await budgetUrl(budgetId) },
    }, reviewerId, to);
  } catch (e) {
    console.error("[notify] revisão", e);
  }
}

export async function notifyClientDecision(companyId: string, budgetId: string, accepted: boolean) {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b) return;
    const to = [...(await usersByIds([b.b.assignedToId, b.b.createdById, b.b.sentById, b.b.approvedById])), ...(await leaders(companyId, ["OWNER"]))];
    const rows = summaryRows(b);
    if (!accepted && b.b.declineReason) rows.push(["Motivo", b.b.declineReason]);
    await deliver([], accepted ? `🎉 ${b.clientName} aceitou a proposta nº ${b.b.number}` : `${b.clientName} recusou a proposta nº ${b.b.number}`, brand, {
      brand,
      title: accepted ? "Proposta aceita!" : "Proposta recusada",
      intro: accepted
        ? `${b.b.clientSignatureName ?? b.clientName} assinou a proposta nº ${b.b.number}. A obra já foi criada com as etapas do serviço.`
        : `O cliente recusou a proposta nº ${b.b.number}. Vale entrar em contato para entender e, se fizer sentido, enviar uma nova versão.`,
      rows,
      button: { label: accepted ? "Ver a obra" : "Ver proposta", url: await budgetUrl(budgetId) },
    }, undefined, to);
  } catch (e) {
    console.error("[notify] decisão do cliente", e);
  }
}

/* ------------------------------- para o cliente ------------------------------- */

export async function confirmRequestToClient(companyId: string, budgetId: string) {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b?.clientEmail) return;
    const c = brand.settings.content.contact;
    const rows: [string, string][] = [];
    if (b.b.serviceName) rows.push(["Serviço", b.b.serviceName]);
    if (c.whatsapp) rows.push(["WhatsApp", formatPhone(c.whatsapp)]);
    if (c.phone) rows.push(["Telefone", formatPhone(c.phone)]);
    const { html, text } = brandedEmail({
      brand,
      title: "Recebemos seu pedido de orçamento",
      intro: `Olá, ${b.clientName.split(" ")[0]}! Obrigado pelo contato. ${brand.settings.content.quote.successMessage}`,
      rows,
      button: brand.slug ? { label: `Ver site da ${brand.companyName}`, url: `${await appUrl()}/${brand.slug}` } : undefined,
    });
    await sendEmail({ to: b.clientEmail, subject: `Recebemos seu pedido — ${brand.companyName}`, html, text, fromName: brand.companyName, replyTo: brand.replyTo });
  } catch (e) {
    console.error("[notify] confirmação ao cliente", e);
  }
}

/** Envia o link da proposta por e-mail. O link precisa ser o vigente do orçamento. */
export async function emailProposalToClient(companyId: string, budgetId: string, link: string) {
  const b = await budgetInfo(budgetId);
  if (!b || b.b.companyId !== companyId) throw new ActionError("Orçamento não encontrado.");
  if (!b.clientEmail) throw new ActionError("O cliente não tem e-mail cadastrado.");
  const token = link.split("/p/")[1]?.split(/[?#]/)[0] ?? "";
  if (!token || b.b.publicTokenHash !== sha256(token)) throw new ActionError("Este link não é mais válido. Gere um novo.");
  if (!emailConfigured()) throw new ActionError("O envio de e-mail não está configurado.");
  const brand = await brandOf(companyId);
  const { html, text } = brandedEmail({
    brand,
    title: `Sua proposta nº ${b.b.number}`,
    intro: `Olá, ${b.clientName.split(" ")[0]}! Segue a proposta da ${brand.companyName}. Você pode ver todos os detalhes e aprovar online, pelo celular ou computador.`,
    rows: [...summaryRows(b).slice(1), ["Válida até", b.b.expiresAt ? b.b.expiresAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—"]],
    button: { label: "Ver e aprovar a proposta", url: link },
    note: "Ficou com alguma dúvida? É só responder este e-mail.",
  });
  const ok = await sendEmail({ to: b.clientEmail, subject: `Proposta nº ${b.b.number} — ${brand.companyName}`, html, text, fromName: brand.companyName, replyTo: brand.replyTo });
  if (!ok) throw new ActionError("Não foi possível enviar o e-mail agora. Tente de novo ou use o WhatsApp.");
  return { email: b.clientEmail };
}

/** Cópia da proposta assinada para o cliente. */
export async function sendSignedCopyToClient(companyId: string, budgetId: string, link: string) {
  try {
    const [brand, b] = await Promise.all([brandOf(companyId), budgetInfo(budgetId)]);
    if (!b?.clientEmail) return;
    const [proj] = await db.select({ token: schema.projects.trackToken }).from(schema.projects).where(eq(schema.projects.budgetId, budgetId));
    const [co] = await db.select({ plan: schema.companies.plan }).from(schema.companies).where(eq(schema.companies.id, companyId));
    const track = proj?.token && planOf(co?.plan).features.projects ? await trackUrl(proj.token) : null;
    const { html, text } = brandedEmail({
      brand,
      title: "Proposta aprovada — obrigado!",
      intro: `Olá, ${b.clientName.split(" ")[0]}! Confirmamos a sua aprovação da proposta nº ${b.b.number}. A ${brand.companyName} vai entrar em contato para combinar o início.`,
      rows: summaryRows(b).slice(1),
      button: { label: "Ver proposta assinada", url: link },
      link: track ? { label: "Acompanhar o andamento da obra", url: track } : undefined,
      note: "Guarde este e-mail: pelo link você pode ver e baixar a proposta assinada quando quiser" + (track ? " e acompanhar as etapas e fotos da obra." : "."),
    });
    await sendEmail({ to: b.clientEmail, subject: `Proposta nº ${b.b.number} aprovada — ${brand.companyName}`, html, text, fromName: brand.companyName, replyTo: brand.replyTo });
  } catch (e) {
    console.error("[notify] cópia assinada", e);
  }
}
