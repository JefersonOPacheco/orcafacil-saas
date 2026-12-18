/**
 * Dados de demonstração para desenvolvimento local.
 * Uso: npm run seed:dev
 */
import { eq, sql } from "drizzle-orm";
import { db, pool, schema } from "../src/db";
import { hashPassword } from "../src/server/auth";
import { createCompany } from "../src/server/platform";
import { applyDrywallTemplate } from "../src/server/templates";

async function user(email: string, name: string, password: string, extra: Partial<typeof schema.users.$inferInsert> = {}) {
  const [u] = await db
    .insert(schema.users)
    .values({ email, name, passwordHash: await hashPassword(password), ...extra })
    .returning({ id: schema.users.id });
  return u.id;
}

async function main() {
  await db.execute(sql`truncate users, companies, rate_limits, platform_leads, platform_settings restart identity cascade`);
  const admin = await user("dono@plataforma.test", "Dono da Plataforma", "Plataforma123", { isPlatformAdmin: true });
  const { companyId } = await createCompany({ userId: admin }, { name: "Drywall Prime", slug: "drywall-prime", ownerName: "Ana Souza", ownerEmail: "admin@prime.test", template: "drywall", siteEnabled: true });
  await db.update(schema.users).set({ passwordHash: await hashPassword("Admin12345"), mustChangePassword: false }).where(eq(schema.users.email, "admin@prime.test"));
  const gestor = await user("gestor@prime.test", "Carlos Gestor", "Gestor12345");
  const colab = await user("colab@prime.test", "Bruno Colaborador", "Colab12345");
  const depts = await db.select().from(schema.departments).where(eq(schema.departments.companyId, companyId));
  const dept = (n: string) => depts.find((d) => d.name === n)?.id ?? null;
  await db.insert(schema.memberships).values([
    { userId: gestor, companyId, role: "MANAGER", employeeCode: "0002", departmentId: dept("Comercial"), jobTitle: "Gerente comercial" },
    { userId: colab, companyId, role: "COLLABORATOR", managerUserId: gestor, employeeCode: "0003", departmentId: dept("Comercial"), jobTitle: "Orçamentista" },
  ]);
  await db
    .update(schema.companySettings)
    .set({
      content: {
        seo: { title: "Drywall Prime — Forros e paredes em drywall" },
        hero: { badge: "Atendemos toda a Grande SP", title: "Forros, paredes e revestimentos em drywall", subtitle: "Obra limpa, rápida e com preço claro por metro quadrado. Peça seu orçamento e receba a proposta em até 24 horas." },
        contact: { phone: "(11) 4000-0000", whatsapp: "11 99999-0000", email: "contato@prime.test", city: "São Paulo e região", hours: "Seg a sex, 8h às 18h", instagram: "https://instagram.com/drywallprime" },
        faq: { show: true, items: [{ q: "Vocês fazem a medição?", a: "Sim, a visita técnica é gratuita na capital." }, { q: "Quanto tempo leva?", a: "Um forro de 30 m² fica pronto em 2 a 3 dias." }] },
      },
      business: { legalName: "Drywall Prime Ltda", document: "11.222.333/0001-81", collaborator: { budgets: true, clients: true, projectUpdates: true } },
    })
    .where(eq(schema.companySettings.companyId, companyId));

  // Segunda empresa para testar isolamento
  const other = await createCompany({ userId: admin }, { name: "Outra Empresa", slug: "outra-empresa", ownerName: "Zeca", ownerEmail: "admin@outra.test", template: "vazio", siteEnabled: true });
  await applyDrywallTemplate(db, other.companyId);
  await db.update(schema.users).set({ passwordHash: await hashPassword("Outra12345"), mustChangePassword: false }).where(eq(schema.users.email, "admin@outra.test"));

  console.log("Pronto. Logins:\n  plataforma: dono@plataforma.test / Plataforma123\n  admin: admin@prime.test / Admin12345\n  gestor: gestor@prime.test / Gestor12345\n  colaborador: colab@prime.test / Colab12345\n  outra empresa: admin@outra.test / Outra12345");
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
