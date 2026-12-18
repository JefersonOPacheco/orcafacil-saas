"use server";

import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import {
  ActionError, clearRateLimit, createSession, destroyAllSessionsOf, destroySession, getClientIp, getSession, hashPassword,
  rateLimit, requireUser, switchSessionCompany, userCompanies, verifyDummy, verifyPassword,
} from "@/server/auth";
import { audit } from "@/server/audit";
import { run, type ActionResult } from "@/server/action";
import { completePasswordReset, requestPasswordReset } from "@/server/password-reset";
import { emailConfigured } from "@/server/email";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido").max(120),
  password: z.string().min(1, "Informe a senha").max(200),
});

export async function loginAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;
  const ip = await getClientIp();

  // Limite: 5 tentativas por e-mail a cada 15 min e 30 por IP.
  const okEmail = await rateLimit(`login:email:${email}`, 5, 900);
  const okIp = await rateLimit(`login:ip:${ip}`, 30, 900);
  if (!okEmail || !okIp) return { ok: false, error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };

  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (!user) {
    await verifyDummy(password);
    return { ok: false, error: "E-mail ou senha incorretos." };
  }
  if (!(await verifyPassword(password, user.passwordHash)) || !user.active) {
    await audit({ userId: user.id }, "auth.login_failed");
    return { ok: false, error: "E-mail ou senha incorretos." };
  }

  const memberships = await db
    .select({ companyId: schema.memberships.companyId, status: schema.companies.status })
    .from(schema.memberships)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.memberships.companyId))
    .where(and(eq(schema.memberships.userId, user.id), eq(schema.memberships.active, true)))
    .orderBy(asc(schema.memberships.createdAt));
  const active = memberships.find((m) => m.status === "ACTIVE");
  if (!active && !user.isPlatformAdmin) {
    return { ok: false, error: memberships.length ? "O acesso desta empresa está suspenso. Fale com o suporte." : "Sua conta não está vinculada a nenhuma empresa." };
  }

  await clearRateLimit(`login:email:${email}`);
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await createSession(user.id, active?.companyId ?? null);
  await audit({ userId: user.id, companyId: active?.companyId }, "auth.login");
  // Quem trabalha em mais de uma empresa escolhe em qual entrar.
  const many = memberships.filter((m) => m.status === "ACTIVE").length > 1;
  redirect(user.mustChangePassword ? "/trocar-senha" : many ? "/escolher-empresa" : active ? "/app" : "/plataforma");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

const pwSchema = z
  .object({
    current: z.string().max(200).optional(),
    password: z
      .string()
      .min(8, "A senha precisa ter pelo menos 8 caracteres")
      .max(200)
      .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letras e números na senha"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem", path: ["confirm"] });

export async function changePasswordAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const s = await requireUser();
    const input = pwSchema.parse({ current: fd.get("current") ?? undefined, password: fd.get("password"), confirm: fd.get("confirm") });
    const [user] = await db.select().from(schema.users).where(eq(schema.users.id, s.user.id));
    if (!user.mustChangePassword) {
      if (!input.current || !(await verifyPassword(input.current, user.passwordHash))) {
        throw new ActionError("Senha atual incorreta.");
      }
    }
    if (input.current && input.current === input.password) {
      throw new ActionError("A nova senha precisa ser diferente da atual.");
    }
    await db.update(schema.users).set({ passwordHash: await hashPassword(input.password), mustChangePassword: false, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
    // Encerra as outras sessões e mantém a atual.
    const session = await getSession();
    await destroyAllSessionsOf(user.id);
    await createSession(user.id, session?.company?.companyId ?? null);
    await audit({ userId: user.id, companyId: session?.company?.companyId }, "auth.password_changed");
    if (user.mustChangePassword) redirect(user.isPlatformAdmin && !session?.company ? "/plataforma" : "/app");
  });
}

export async function forgotPasswordAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const email = z.string().trim().toLowerCase().email("Informe um e-mail válido").max(120).parse(fd.get("email"));
    if (!emailConfigured()) throw new ActionError("O envio de e-mail não está disponível. Peça ao administrador da sua empresa para gerar uma nova senha.");
    const ip = await getClientIp();
    const okEmail = await rateLimit(`reset:email:${email}`, 3, 3600);
    const okIp = await rateLimit(`reset:ip:${ip}`, 10, 3600);
    // Mesmo com limite estourado responde igual, para não dar pistas.
    if (okEmail && okIp) await requestPasswordReset(email);
  });
}

export async function resetPasswordWithTokenAction(token: string, _: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const ip = await getClientIp();
    if (!(await rateLimit(`reset:token:${ip}`, 20, 3600))) throw new ActionError("Muitas tentativas. Tente mais tarde.");
    await completePasswordReset(token, { password: fd.get("password"), confirm: fd.get("confirm") });
  });
  if (r.ok) redirect("/login?senha=redefinida");
  return r;
}

export async function chooseCompanyAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const s = await requireUser();
    const companyId = String(fd.get("companyId") ?? "");
    const list = await userCompanies(s.user.id);
    if (!list.some((c) => c.companyId === companyId)) throw new ActionError("Você não tem acesso a esta empresa.");
    await switchSessionCompany(companyId);
    await audit({ userId: s.user.id, companyId }, "auth.switch_company");
  });
  if (r.ok) redirect("/app");
  return r;
}
