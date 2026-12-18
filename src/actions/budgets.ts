"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ActionError, companyAction, getClientIp, rateLimit } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import * as B from "@/server/budgets";
import { audit } from "@/server/audit";
import { getPublicSite } from "@/server/public-site";
import * as N from "@/server/notify";
import { getBudget } from "@/server/budgets";

async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const idOf = (fd: FormData) => String(fd.get("id") ?? "");

export async function saveBudgetAction(payload: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const ctx = await companyAction();
    const r = await B.saveBudget(ctx, payload);
    revalidatePath("/app", "layout");
    return r;
  });
}

export async function submitBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    const id = idOf(fd);
    await B.submitForApproval(ctx, id);
    after(() => N.notifySubmitted(ctx.companyId, id, ctx.userId, ctx.user.name));
    revalidatePath("/app", "layout");
  });
}

export async function approveBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    const id = idOf(fd);
    await B.approveBudget(ctx, id);
    after(() => N.notifyReviewed(ctx.companyId, id, true, ctx.userId, ctx.user.name));
    revalidatePath("/app", "layout");
  });
}

export async function rejectBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    const id = idOf(fd);
    const note = String(fd.get("note") ?? "");
    await B.rejectBudget(ctx, id, note);
    after(() => N.notifyReviewed(ctx.companyId, id, false, ctx.userId, ctx.user.name, note.trim()));
    revalidatePath("/app", "layout");
  });
}

export async function sendBudgetAction(_: unknown, fd: FormData): Promise<ActionResult<{ link: string }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    const { token } = await B.sendBudget(ctx, idOf(fd));
    // Sem revalidatePath aqui: recarregar a página agora apagaria o link da tela.
    // O botão "Pronto, já enviei" atualiza a página depois que o link foi copiado.
    return { link: `${await baseUrl()}/p/${token}` };
  });
}

export async function reopenBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    await B.reopenBudget(ctx, idOf(fd));
    revalidatePath("/app", "layout");
  });
}

export async function cancelBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    await B.cancelBudget(ctx, idOf(fd));
    revalidatePath("/app", "layout");
  });
}

export async function duplicateBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const ctx = await companyAction();
    return B.duplicateBudget(ctx, idOf(fd));
  });
  if (r.ok) redirect(`/app/orcamentos/${(r as { id: string }).id}/editar`);
  return r;
}

export async function deleteBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await B.deleteBudget(ctx, idOf(fd));
    revalidatePath("/app", "layout");
  });
  if (r.ok) redirect("/app/orcamentos");
  return r;
}

export async function assignBudgetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    await B.assignBudget(ctx, idOf(fd), String(fd.get("userId") ?? ""));
    revalidatePath("/app", "layout");
  });
}

/* ------------------------- ações públicas (cliente) ------------------------- */

export async function signProposalAction(token: string, payload: unknown): Promise<ActionResult> {
  return run(async () => {
    const ip = await getClientIp();
    if (!(await rateLimit(`sign:${ip}`, 20, 3600))) throw new ActionError("Muitas tentativas. Tente mais tarde.");
    const h = await headers();
    const r = await B.signBudget(token, payload, { ip, userAgent: h.get("user-agent") ?? "" });
    const link = `${await baseUrl()}/p/${token}`;
    after(async () => {
      await N.notifyClientDecision(r.companyId, r.id, true);
      await N.sendSignedCopyToClient(r.companyId, r.id, link);
    });
    revalidatePath(`/p/${token}`);
  });
}

export async function declineProposalAction(token: string, reason: string): Promise<ActionResult> {
  return run(async () => {
    const ip = await getClientIp();
    if (!(await rateLimit(`sign:${ip}`, 20, 3600))) throw new ActionError("Muitas tentativas. Tente mais tarde.");
    const r = await B.declineBudget(token, reason);
    after(() => N.notifyClientDecision(r.companyId, r.id, false));
    revalidatePath(`/p/${token}`);
  });
}

export async function quoteRequestAction(slug: string, _: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    // Campo invisível: robôs preenchem, pessoas não.
    if (String(fd.get("website") ?? "")) return;
    const site = await getPublicSite(slug);
    if (!site || !site.company.siteEnabled) throw new ActionError("Empresa não encontrada.");
    const ip = await getClientIp();
    if (!(await rateLimit(`quote:${site.company.id}:${ip}`, 5, 3600))) {
      throw new ActionError("Você já enviou vários pedidos. Tente novamente mais tarde ou chame no WhatsApp.");
    }
    const qty = String(fd.get("quantity") ?? "").replace(",", ".");
    const created = await B.createPublicRequest(site.company.id, {
      name: fd.get("name"),
      phone: fd.get("phone"),
      email: fd.get("email") ?? "",
      serviceId: fd.get("serviceId") || null,
      quantity: qty ? Number(qty) : undefined,
      unknownQuantity: fd.get("unknownQuantity") === "on" || !qty,
      city: fd.get("city") ?? "",
      message: fd.get("message") ?? "",
    });
    await audit({ companyId: site.company.id }, "public.quote_request");
    after(async () => {
      await N.notifyNewSiteRequest(site.company.id, created.id);
      await N.confirmRequestToClient(site.company.id, created.id);
    });
  });
}

/** Envia ao cliente, por e-mail, o link de assinatura que acabou de ser gerado. */
export async function emailProposalAction(id: string, link: string): Promise<ActionResult<{ email: string }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    const b = await getBudget(ctx, id);
    if (!b) throw new ActionError("Orçamento não encontrado.");
    const r = await N.emailProposalToClient(ctx.companyId, id, link);
    await B.addBudgetEvent(ctx, id, "emailed", `Para ${r.email}`);
    return r;
  });
}
