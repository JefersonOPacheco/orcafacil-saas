import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./crypto";
import type { Role } from "@/lib/budget-status";

export const SESSION_COOKIE = "of_session";
const SESSION_DAYS = 14;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}
/** Hash usado quando o e-mail não existe, para o tempo de resposta não revelar quais contas existem. */
let dummyHash: Promise<string> | null = null;
export async function verifyDummy(pw: string) {
  dummyHash ??= bcrypt.hash("senha-inexistente-" + Math.random(), 12);
  await bcrypt.compare(pw, await dummyHash).catch(() => false);
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "local").trim().slice(0, 64);
}

/* --------------------------- limite de tentativas --------------------------- */

/** Retorna true se ainda dentro do limite. Janela fixa guardada no banco (funciona em serverless). */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at)
    values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then now() + make_interval(secs => ${windowSeconds}) else rate_limits.reset_at end
    returning count
  `);
  return Number(rows.rows[0]?.count ?? 0) <= limit;
}
export async function clearRateLimit(key: string) {
  await db.delete(schema.rateLimits).where(eq(schema.rateLimits.key, key));
}

/* --------------------------------- sessões --------------------------------- */

export async function createSession(userId: string, companyId: string | null) {
  const token = randomToken(32);
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(schema.sessions).values({
    tokenHash: sha256(token),
    userId,
    companyId,
    expiresAt,
    ip: await getClientIp(),
    userAgent: (h.get("user-agent") || "").slice(0, 300),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Troca a empresa da sessão atual (quem trabalha em mais de uma empresa). */
export async function switchSessionCompany(companyId: string) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) throw new ActionError("Faça login novamente.");
  await db.update(schema.sessions).set({ companyId }).where(eq(schema.sessions.tokenHash, sha256(token)));
}

/** Empresas ativas de que a pessoa faz parte. */
export async function userCompanies(userId: string) {
  return db
    .select({ companyId: schema.companies.id, name: schema.companies.name, slug: schema.companies.slug, role: schema.memberships.role })
    .from(schema.memberships)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.memberships.companyId))
    .where(and(eq(schema.memberships.userId, userId), eq(schema.memberships.active, true), eq(schema.companies.status, "ACTIVE")))
    .orderBy(asc(schema.companies.name));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessionsOf(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  mustChangePassword: boolean;
};

export type CompanyCtx = {
  user: SessionUser;
  userId: string;
  companyId: string;
  companySlug: string;
  companyName: string;
  role: Role;
};

type SessionData = { user: SessionUser; company: Omit<CompanyCtx, "user" | "userId"> | null; tokenHash: string };

/** Lê e valida a sessão. Memorizado por requisição. */
export const getSession = cache(async (): Promise<SessionData | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const tokenHash = sha256(token);
  const [s] = await db
    .select({
      expiresAt: schema.sessions.expiresAt,
      companyId: schema.sessions.companyId,
      user: {
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        isPlatformAdmin: schema.users.isPlatformAdmin,
        mustChangePassword: schema.users.mustChangePassword,
        active: schema.users.active,
      },
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.tokenHash, tokenHash))
    .limit(1);
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;

  let company: SessionData["company"] = null;
  if (s.companyId) {
    const [m] = await db
      .select({
        role: schema.memberships.role,
        companyId: schema.companies.id,
        companySlug: schema.companies.slug,
        companyName: schema.companies.name,
        status: schema.companies.status,
      })
      .from(schema.memberships)
      .innerJoin(schema.companies, eq(schema.companies.id, schema.memberships.companyId))
      .where(
        and(
          eq(schema.memberships.userId, s.user.id),
          eq(schema.memberships.companyId, s.companyId),
          eq(schema.memberships.active, true),
        ),
      )
      .limit(1);
    if (m && m.status === "ACTIVE") {
      company = { role: m.role, companyId: m.companyId, companySlug: m.companySlug, companyName: m.companyName };
    }
  }
  const { active: _a, ...user } = s.user;
  return { user, company, tokenHash };
});

export async function requireUser(): Promise<SessionData> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** Exige usuário logado em uma empresa ativa, opcionalmente com um dos papéis informados. */
export async function requireCompany(roles?: Role[]): Promise<CompanyCtx> {
  const s = await requireUser();
  if (s.user.mustChangePassword) redirect("/trocar-senha");
  if (!s.company) {
    if (s.user.isPlatformAdmin) redirect("/plataforma");
    redirect("/login?erro=sem-empresa");
  }
  if (roles && !roles.includes(s.company.role)) redirect("/app?erro=sem-permissao");
  return { user: s.user, userId: s.user.id, ...s.company };
}

/** Versão para server actions: lança erro em vez de redirecionar quando falta permissão. */
export async function companyAction(roles?: Role[]): Promise<CompanyCtx> {
  const s = await getSession();
  if (!s || !s.company) throw new ActionError("Sessão expirada. Entre novamente.");
  if (s.user.mustChangePassword) throw new ActionError("Troque sua senha antes de continuar.");
  if (roles && !roles.includes(s.company.role)) throw new ActionError("Você não tem permissão para esta ação.");
  return { user: s.user, userId: s.user.id, ...s.company };
}

export async function requirePlatformAdmin() {
  const s = await requireUser();
  if (!s.user.isPlatformAdmin) redirect("/app");
  if (s.user.mustChangePassword) redirect("/trocar-senha");
  return s;
}

export class ActionError extends Error {}
