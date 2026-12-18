"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, createSession, getSession, hashPassword } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { createCompany, resetOwnerPassword, setCompanyStatus, slugify, updateBilling, updateCompany } from "@/server/platform";
import { audit } from "@/server/audit";
import { appUrl, sendAccessEmail } from "@/server/email";

async function platformActor() {
  const s = await getSession();
  if (!s?.user.isPlatformAdmin) throw new ActionError("Acesso restrito ao dono da plataforma.");
  return { userId: s.user.id };
}

export async function createCompanyAction(_: unknown, fd: FormData): Promise<ActionResult<{ password: string | null; slug: string; existingUser: boolean; emailSent: boolean }>> {
  return run(async () => {
    const actor = await platformActor();
    const name = String(fd.get("name") ?? "");
    const slug = String(fd.get("slug") || slugify(name));
    const r = await createCompany(actor, {
      name,
      slug,
      ownerName: fd.get("ownerName"),
      ownerEmail: fd.get("ownerEmail"),
      template: fd.get("template") || "drywall",
      siteEnabled: fd.get("usage") === "site",
    });
    revalidatePath("/plataforma");
    let emailSent = false;
    if (r.password) {
      emailSent = await sendAccessEmail({
        to: String(fd.get("ownerEmail")).trim().toLowerCase(),
        name: String(fd.get("ownerName")),
        companyName: name,
        password: r.password,
        employeeCode: "0001",
        loginUrl: `${await appUrl()}/login?empresa=${slug}`,
      });
    }
    return { password: emailSent ? null : r.password, slug, existingUser: r.existingUser, emailSent };
  });
}

export async function updateCompanyAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    await updateCompany(actor, String(fd.get("id")), { name: fd.get("name"), slug: fd.get("slug"), status: fd.get("status") });
    revalidatePath("/plataforma");
  });
}

export async function updateBillingAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    const id = String(fd.get("id"));
    await updateBilling(actor, id, { plan: fd.get("plan"), extraUsers: fd.get("extraUsers") ?? 0, paidUntil: fd.get("paidUntil") ?? "", billingNote: fd.get("billingNote") ?? "", siteEnabled: fd.get("siteEnabled") === "on" });
    revalidatePath("/plataforma", "layout");
  });
}

export async function setCompanyStatusAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    await setCompanyStatus(actor, String(fd.get("id")), fd.get("status") === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
    revalidatePath("/plataforma", "layout");
  });
}

export async function resetOwnerPasswordAction(_: unknown, fd: FormData): Promise<ActionResult<{ password?: string; email: string; emailSent: boolean }>> {
  return run(async () => {
    const actor = await platformActor();
    const companyId = String(fd.get("id"));
    const r = await resetOwnerPassword(actor, companyId);
    const [c] = await db.select().from(schema.companies).where(eq(schema.companies.id, companyId));
    const emailSent = await sendAccessEmail({ to: r.email, name: r.name, companyName: c.name, password: r.password, reset: true, loginUrl: `${await appUrl()}/login?empresa=${c.slug}` });
    return emailSent ? { emailSent, email: r.email } : { emailSent, email: r.email, password: r.password };
  });
}

/** Entra no painel de uma empresa como administrador (para suporte). Fica registrado na auditoria. */
export async function enterCompanyAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const actor = await platformActor();
    const companyId = String(fd.get("id"));
    const [m] = await db
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(sql`${schema.memberships.companyId} = ${companyId} and ${schema.memberships.userId} = ${actor.userId}`);
    if (!m) {
      await db.insert(schema.memberships).values({ companyId, userId: actor.userId, role: "OWNER" });
    }
    await createSession(actor.userId, companyId);
    await audit({ userId: actor.userId, companyId }, "platform.enter_company", "company", companyId);
  });
  if (r.ok) redirect("/app");
  return r;
}

/* --------------------------- instalação inicial --------------------------- */

const setupSchema = z
  .object({
    token: z.string().min(1),
    name: z.string().trim().min(2, "Informe seu nome").max(100),
    email: z.string().trim().toLowerCase().email("E-mail inválido"),
    password: z.string().min(10, "Use pelo menos 10 caracteres").max(200).refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letras e números"),
    confirm: z.string(),
    demo: z.boolean(),
  })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem", path: ["confirm"] });

export async function setupAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const input = setupSchema.parse({
      token: fd.get("token") ?? "",
      name: fd.get("name"),
      email: fd.get("email"),
      password: fd.get("password"),
      confirm: fd.get("confirm"),
      demo: fd.get("demo") === "on",
    });
    const expected = process.env.SETUP_TOKEN ?? "";
    const a = Buffer.from(input.token);
    const b = Buffer.from(expected);
    if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) throw new ActionError("Código de instalação inválido.");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users).where(eq(schema.users.isPlatformAdmin, true));
    if (Number(n) > 0) throw new ActionError("A plataforma já foi instalada.");
    const [u] = await db
      .insert(schema.users)
      .values({ email: input.email, name: input.name, passwordHash: await hashPassword(input.password), isPlatformAdmin: true })
      .returning({ id: schema.users.id });
    let companyId: string | null = null;
    if (input.demo) {
      const c = await createCompany({ userId: u.id }, { name: "Empresa Demonstração", slug: "demo", ownerName: input.name, ownerEmail: input.email });
      companyId = c.companyId;
    }
    await createSession(u.id, companyId);
    await audit({ userId: u.id }, "platform.installed");
  });
  if (r.ok) redirect("/plataforma");
  return r;
}
