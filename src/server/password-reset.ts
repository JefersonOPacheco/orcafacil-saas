import "server-only";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, destroyAllSessionsOf, hashPassword } from "./auth";
import { audit } from "./audit";
import { randomToken, sha256 } from "./crypto";
import { appUrl, brandedEmail, sendEmail } from "./email";
import { parseTheme } from "@/lib/site-schema";

const VALID_MINUTES = 60;

/**
 * Envia o link de redefinição. Sempre "dá certo" para quem pede: não revelamos
 * se o e-mail existe (evita que alguém descubra quem tem conta).
 */
export async function requestPasswordReset(email: string) {
  const clean = email.trim().toLowerCase();
  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${clean}`).limit(1);
  if (!user || !user.active) return;

  const token = randomToken(32);
  await db.insert(schema.passwordResets).values({
    tokenHash: sha256(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + VALID_MINUTES * 60_000),
  });

  // Marca da empresa principal da pessoa (se houver).
  const [m] = await db
    .select({ name: schema.companies.name, slug: schema.companies.slug, theme: schema.companySettings.theme })
    .from(schema.memberships)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.memberships.companyId))
    .leftJoin(schema.companySettings, eq(schema.companySettings.companyId, schema.companies.id))
    .where(and(eq(schema.memberships.userId, user.id), eq(schema.memberships.active, true)))
    .orderBy(asc(schema.memberships.createdAt))
    .limit(1);
  const brand = { companyName: m?.name ?? "OrçaFácil", color: m ? parseTheme(m.theme).primary : undefined };
  const url = `${await appUrl()}/redefinir-senha/${token}`;
  const { html, text } = brandedEmail({
    brand,
    title: "Redefinir sua senha",
    intro: `Olá, ${user.name.split(" ")[0]}! Recebemos um pedido para criar uma nova senha para ${user.email}.`,
    button: { label: "Criar nova senha", url },
    note: `O link vale por ${VALID_MINUTES} minutos e só pode ser usado uma vez. Se não foi você, ignore este e-mail — sua senha continua a mesma.`,
  });
  await sendEmail({ to: user.email, subject: `Redefinir senha — ${brand.companyName}`, html, text, fromName: brand.companyName });
  await audit({ userId: user.id }, "auth.password_reset_requested");
}

async function findValid(token: string) {
  if (!token || token.length < 30 || token.length > 80) return null;
  const [r] = await db
    .select({ tokenHash: schema.passwordResets.tokenHash, userId: schema.passwordResets.userId, email: schema.users.email, name: schema.users.name })
    .from(schema.passwordResets)
    .innerJoin(schema.users, eq(schema.users.id, schema.passwordResets.userId))
    .where(
      and(
        eq(schema.passwordResets.tokenHash, sha256(token)),
        isNull(schema.passwordResets.usedAt),
        gt(schema.passwordResets.expiresAt, new Date()),
        eq(schema.users.active, true),
      ),
    )
    .limit(1);
  return r ?? null;
}

export async function checkResetToken(token: string) {
  const r = await findValid(token);
  return r ? { email: r.email, name: r.name } : null;
}

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "A senha precisa ter pelo menos 8 caracteres")
      .max(200)
      .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letras e números na senha"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "As senhas não conferem", path: ["confirm"] });

export async function completePasswordReset(token: string, raw: unknown) {
  const input = newPasswordSchema.parse(raw);
  const r = await findValid(token);
  if (!r) throw new ActionError("Este link expirou ou já foi usado. Peça um novo.");
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ passwordHash: await hashPassword(input.password), mustChangePassword: false, updatedAt: new Date() }).where(eq(schema.users.id, r.userId));
    // Invalida este e qualquer outro link pendente da pessoa.
    await tx.update(schema.passwordResets).set({ usedAt: new Date() }).where(and(eq(schema.passwordResets.userId, r.userId), isNull(schema.passwordResets.usedAt)));
  });
  await destroyAllSessionsOf(r.userId);
  await audit({ userId: r.userId }, "auth.password_reset_done");
}
