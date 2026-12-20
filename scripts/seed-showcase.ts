/**
 * Empresa de demonstração caprichada, usada para gerar as imagens da página de vendas.
 * Uso (só em desenvolvimento): npx tsx --require ./scripts/stub-server-only.cjs scripts/seed-showcase.ts
 */
import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { db, pool, schema } from "../src/db";
import { hashPassword, type CompanyCtx } from "../src/server/auth";
import { createCompany } from "../src/server/platform";
import { createMember } from "../src/server/team";
import { listKits, listServices } from "../src/server/catalog";
import { saveBudget, sendBudget, signBudget, submitForApproval, approveBudget, declineBudget } from "../src/server/budgets";
import { saveContent, saveTheme, saveBusiness, setSlotImage } from "../src/server/settings";
import { expandKit } from "../src/lib/calc";

const SIG = "data:image/png;base64," + readFileSync("/home/claude/showcase/icon.png").toString("base64");

function ctx(companyId: string, userId: string, role: CompanyCtx["role"], name: string): CompanyCtx {
  return { user: { id: userId, name, email: "", isPlatformAdmin: false, mustChangePassword: false }, userId, companyId, companySlug: "silva-drywall", companyName: "Silva Drywall", role };
}

async function main() {
  const [old] = await db.select().from(schema.companies).where(eq(schema.companies.slug, "silva-drywall"));
  if (old) await db.delete(schema.companies).where(eq(schema.companies.id, old.id));
  await db.execute(sql`delete from users where email like '%@silva.test'`);

  const [admin] = await db.select().from(schema.users).where(eq(schema.users.isPlatformAdmin, true)).limit(1);
  const { companyId } = await createCompany({ userId: admin.id }, { name: "Silva Drywall", slug: "silva-drywall", ownerName: "Ana Silva", ownerEmail: "ana@silva.test", siteEnabled: true });
  await db.update(schema.users).set({ passwordHash: await hashPassword("Vitrine12345"), mustChangePassword: false }).where(eq(schema.users.email, "ana@silva.test"));
  const [owner] = await db.select().from(schema.users).where(eq(schema.users.email, "ana@silva.test"));
  const O = ctx(companyId, owner.id, "OWNER", "Ana Silva");

  const depts = await db.select().from(schema.departments).where(eq(schema.departments.companyId, companyId));
  const d = (n: string) => depts.find((x) => x.name === n)!.id;
  const mk = async (name: string, email: string, role: CompanyCtx["role"], jobTitle: string, dept: string, start: string, manager?: string) => {
    const r = await createMember(O, { name, email, role, jobTitle, departmentId: d(dept), startDate: start, managerUserId: manager ?? null });
    await db.update(schema.users).set({ passwordHash: await hashPassword("Vitrine12345"), mustChangePassword: false, lastLoginAt: new Date() }).where(eq(schema.users.id, r.userId));
    return r.userId;
  };
  const marcos = await mk("Marcos Lima", "marcos@silva.test", "MANAGER", "Gerente comercial", "Comercial", "2023-03-01");
  const julia = await mk("Júlia Rocha", "julia@silva.test", "COLLABORATOR", "Orçamentista", "Comercial", "2024-02-12", marcos);
  const pedro = await mk("Pedro Alves", "pedro@silva.test", "COLLABORATOR", "Orçamentista", "Comercial", "2025-06-02", marcos);
  await mk("Rafael Souza", "rafael@silva.test", "COLLABORATOR", "Encarregado de obra", "Obras", "2022-08-15", marcos);
  const M = ctx(companyId, marcos, "MANAGER", "Marcos Lima");
  const J = ctx(companyId, julia, "COLLABORATOR", "Júlia Rocha");
  const P = ctx(companyId, pedro, "COLLABORATOR", "Pedro Alves");

  await saveTheme(O, { primary: "#0f766e", accent: "#fbbf24", dark: "#042f2e", font: "moderna", headingFont: "moderna", radius: "suave", heroOverlay: 55 });
  await saveBusiness(O, { legalName: "Silva Drywall e Gesso Ltda", document: "11.222.333/0001-81", validityDays: 15, maxDiscountCollaborator: 8, paymentTerms: "40% na aprovação, 60% na entrega. Pix ou cartão em até 6x.", proposalTerms: "Valores válidos pelo prazo indicado. Serviços não descritos serão orçados à parte. Garantia de 1 ano para a mão de obra.", collaborator: { budgets: true, clients: true, projectUpdates: true } });
  await saveContent(O, {
    seo: { title: "Silva Drywall — Forros, paredes e gesso em São Paulo", description: "Forros, paredes e revestimentos em drywall com preço claro por m². Peça seu orçamento online." },
    hero: { badge: "Atendemos toda a Grande São Paulo", title: "Forros e paredes de drywall sem sujeira e sem surpresa no preço", subtitle: "Equipe própria, obra limpa e proposta detalhada em até 24 horas. Você aprova pelo celular.", ctaPrimary: "Pedir orçamento grátis", ctaSecondary: "Ver serviços", highlights: ["Orçamento em 24h", "Garantia de 1 ano", "Parcela em 6x"] },
    about: { show: true, title: "15 anos fazendo obra limpa", text: "Somos uma empresa familiar especializada em drywall. Cuidamos de tudo: medição, material, execução e limpeza. Você acompanha cada etapa da sua obra.", bullets: ["Equipe própria e treinada", "Obra limpa e organizada", "Garantia por escrito", "Material de primeira linha"] },
    contact: { phone: "(11) 4002-8922", whatsapp: "11 98888-7777", email: "contato@silvadrywall.com.br", address: "Rua das Palmeiras, 120 — São Paulo/SP", city: "São Paulo e Grande SP", hours: "Seg a sex 8h–18h · Sáb 8h–12h", instagram: "https://instagram.com/silvadrywall", showWhatsappButton: true },
    faq: { show: true, title: "Perguntas frequentes", items: [{ q: "A visita para medir é paga?", a: "Não. A medição é gratuita em São Paulo e Grande SP." }, { q: "Quanto tempo demora um forro?", a: "Um forro de 30 m² fica pronto em 2 a 3 dias." }, { q: "Vocês fazem a pintura?", a: "Sim, entregamos com massa, lixa e pintura se você quiser." }] },
    stats: { show: true, items: [{ value: "350+", label: "obras entregues" }, { value: "15 anos", label: "de experiência" }, { value: "1 ano", label: "de garantia" }, { value: "24h", label: "para a proposta" }] },
    testimonials: { show: true, title: "Quem contratou, recomenda", items: [{ name: "Fernanda Castro", place: "Moema", text: "Fizeram o forro da sala e da cozinha em dois dias. Não ficou poeira nenhuma e o preço foi exatamente o da proposta." }, { name: "Ricardo Nogueira", place: "Pinheiros", text: "Gostei de acompanhar a obra pelo celular, com fotos de cada etapa. Muito profissional." }, { name: "Clínica Bem Estar", place: "Santana", text: "Dividimos as salas com parede acústica. Cumpriram o prazo e trabalharam no horário combinado com o prédio." }] },
    footer: { text: "Forros, paredes e revestimentos em drywall com garantia.", showStaffLink: true, staffLinkText: "Área da equipe" },
  });
  const file = (p: string) => new File([readFileSync(p)], p.split("/").pop()!, { type: "image/png" });
  await setSlotImage(O, "logo", file("/home/claude/showcase/logo.png"));
  await setSlotImage(O, "favicon", file("/home/claude/showcase/icon.png"));

  const services = await listServices(companyId);
  const kits = await listKits(companyId);
  const svc = (n: string) => services.find((s) => s.name.startsWith(n))!;
  const kit = (n: string) => kits.find((k) => k.name.startsWith(n))!;

  const clients = ["Fernanda Castro", "Ricardo Nogueira", "Construtora Horizonte", "Patrícia Mendes", "Clínica Bem Estar", "Eduardo Martins", "Camila Ferreira", "Escritório Lopes & Associados", "Bruno Carvalho", "Luciana Prado", "Restaurante Sabor da Vila", "Thiago Moreira", "Mariana Duarte", "Academia Movimento", "Gustavo Ribeiro", "Aline Barbosa", "Loja Casa Bonita", "Rodrigo Teixeira", "Vanessa Lima", "Paulo Henrique"];
  const plan: [number, CompanyCtx, string, string, number, "won" | "lost" | "sent" | "pending" | "draft"][] = [];
  const who = [J, P, M];
  let sentToken = "";
  for (let i = 0; i < 20; i++) {
    const kind = i % 3 === 0 ? "Forro" : i % 3 === 1 ? "Parede" : "Revestimento";
    const k = kind === "Forro" ? "Forro de drywall (teto rebaixado) — liso" : kind === "Parede" ? (i % 2 ? "Parede de drywall — acústica" : "Parede de drywall — simples") : "Revestimento de parede";
    const area = [18, 24, 32, 45, 60, 28, 75, 38, 52, 22][i % 10];
    const status = i < 10 ? (i % 4 === 3 ? "lost" : "won") : i < 14 ? "sent" : i < 17 ? (i === 14 ? "pending" : "won") : "draft";
    plan.push([i, who[i % 3], kind, k, area, status as never]);
  }
  for (const [i, by, kind, k, area, status] of plan) {
    const s = svc(kind === "Parede" ? "Parede" : kind);
    const { id } = await saveBudget(by, {
      newClient: { name: clients[i], phone: `11 9${String(8000 + i * 37).padStart(4, "0")}-${String(1000 + i * 91).slice(0, 4)}`, email: `cliente${i}@exemplo.test` },
      serviceId: s.id,
      quantity: area,
      items: expandKit(area, kit(k).rules),
      discountPercent: i % 5 === 0 ? 5 : 0,
      notes: "Prazo de execução: 3 a 5 dias úteis após a aprovação. Inclui limpeza da obra.",
      startDate: `2027-01-${String(4 + (i % 20)).padStart(2, "0")}`,
      endDate: `2027-01-${String(8 + (i % 20)).padStart(2, "0")}`,
      address: { city: "São Paulo", state: "SP", district: ["Pinheiros", "Moema", "Tatuapé", "Santana", "Vila Mariana"][i % 5] },
    });
    if (status === "draft") continue;
    if (by.role === "COLLABORATOR") {
      await submitForApproval(by, id);
      if (status === "pending") continue;
      await approveBudget(M, id);
    }
    const { token } = await sendBudget(M, id);
    if (status === "sent") sentToken = token;
    if (status === "won") await signBudget(token, { name: clients[i], signature: SIG, agree: true }, { ip: "189.0.0." + i, userAgent: "Mozilla/5.0" });
    if (status === "lost") await declineBudget(token, "Achei o prazo longo para a minha obra");
    if (status === "sent" && i % 2 === 0) await db.update(schema.budgets).set({ viewedAt: new Date(), lastViewedAt: new Date(), viewCount: 2 }).where(eq(schema.budgets.id, id));
    // espalha a história pelos últimos 6 meses
    const daysAgo = status === "sent" ? 3 + (i % 5) : 170 - i * 9;
    const created = new Date(Date.now() - daysAgo * 86400_000);
    await db
      .update(schema.budgets)
      .set({
        createdAt: created,
        sentAt: new Date(created.getTime() + 86400_000),
        expiresAt: new Date(created.getTime() + (status === "sent" ? daysAgo + 2 : 16) * 86400_000),
        clientSignedAt: status === "won" ? new Date(created.getTime() + (2 + (i % 4)) * 86400_000) : undefined,
      })
      .where(eq(schema.budgets.id, id));
  }
  // obras com andamento variado
  const projects = await db.select().from(schema.projects).where(eq(schema.projects.companyId, companyId));
  for (const [n, p] of projects.entries()) {
    const stages = await db.select().from(schema.projectStages).where(eq(schema.projectStages.projectId, p.id)).orderBy(schema.projectStages.sortOrder);
    const done = n < 3 ? stages.length : Math.min(stages.length - 1, 1 + (n % 4));
    for (const [j, st] of stages.entries()) {
      if (j < done) await db.update(schema.projectStages).set({ done: true, doneAt: new Date() }).where(eq(schema.projectStages.id, st.id));
    }
    await db.update(schema.projects).set({ status: n < 3 ? "DONE" : "IN_PROGRESS", startDate: "2026-12-08", endDate: "2026-12-22" }).where(eq(schema.projects.id, p.id));
  }
  // Empresa "pronta": sem o quadro de primeiros passos nas fotos.
  const [cs] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  await db.update(schema.companySettings).set({ business: { ...(cs?.business as object), onboardingHidden: true } }).where(eq(schema.companySettings.companyId, companyId));
  console.log("ok", companyId);
  // Link de uma proposta enviada (para tirar as fotos da página de vendas).
  if (sentToken) (await import("node:fs")).writeFileSync("/tmp/showcase-token.txt", sentToken);
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
