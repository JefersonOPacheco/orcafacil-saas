import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": "10.0.0.1", "user-agent": "vitest" }),
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { resetDb } from "./support/db";
import type { CompanyCtx } from "@/server/auth";
import { createCompany } from "@/server/platform";
import { createMember } from "@/server/team";
import {
  approveBudget, createPublicRequest, declineBudget, duplicateBudget, getBudget, getPublicBudget, getStats, listBudgets,
  rejectBudget, reopenBudget, saveBudget, sendBudget, signBudget, submitForApproval,
} from "@/server/budgets";
import { importMaterialRows, importMaterialsCsv, listKits, listMaterials, listServices, saveMaterial } from "@/server/catalog";
import { getPerformance } from "@/server/performance";
import { checkResetToken, completePasswordReset, requestPasswordReset } from "@/server/password-reset";
import { getOnboarding } from "@/server/onboarding";
import { createHash } from "node:crypto";
import { listExpiringSoon, recordProposalView } from "@/server/budgets";
import { verifyPassword } from "@/server/auth";
import { buildExport } from "@/server/exports";
import { toCsv, toXlsx, readXlsx } from "@/server/spreadsheet";
import { expandKit } from "@/lib/calc";
import { getProject, listClients, listProjects, updateProject } from "@/server/clients-projects";
import { listCompanies } from "@/server/platform";
import { createMember as createMember2, deleteDepartment, listDepartments, listTeam, saveDepartment, updateMember } from "@/server/team";

const SIG = "data:image/png;base64,iVBORw0KGgo=";
const SCHED = { startDate: "2027-01-11", endDate: "2027-01-22" };
let A: { owner: CompanyCtx; manager: CompanyCtx; collab: CompanyCtx; other: CompanyCtx };
let B: { owner: CompanyCtx };

function ctxOf(companyId: string, slug: string, userId: string, role: CompanyCtx["role"], name: string = role): CompanyCtx {
  return {
    user: { id: userId, name, email: `${role}@x.com`, isPlatformAdmin: false, mustChangePassword: false },
    userId, companyId, companySlug: slug, companyName: slug, role,
  };
}

async function ownerCtx(companyId: string, slug: string) {
  const [m] = await db.select().from(schema.memberships).where(eq(schema.memberships.companyId, companyId));
  return ctxOf(companyId, slug, m.userId, "OWNER");
}

beforeAll(async () => {
  await resetDb();
  const [admin] = await db.insert(schema.users).values({ email: "root@x.com", name: "Root", passwordHash: "x", isPlatformAdmin: true }).returning();
  const a = await createCompany({ userId: admin.id }, { name: "Empresa A", slug: "empresa-a", ownerName: "Dono A", ownerEmail: "dono@a.com", siteEnabled: true });
  const b = await createCompany({ userId: admin.id }, { name: "Empresa B", slug: "empresa-b", ownerName: "Dono B", ownerEmail: "dono@b.com" });
  expect(a.password).toBeTruthy();
  const ownerA = await ownerCtx(a.companyId, "empresa-a");
  const mgr = await createMember(ownerA, { name: "Gestor", email: "gestor@a.com", role: "MANAGER" });
  const col = await createMember(ownerA, { name: "Colab", email: "colab@a.com", role: "COLLABORATOR", managerUserId: mgr.userId });
  const other = await createMember(ownerA, { name: "Outro", email: "outro@a.com", role: "COLLABORATOR" });
  A = {
    owner: ownerA,
    manager: ctxOf(a.companyId, "empresa-a", mgr.userId, "MANAGER", "Gestor"),
    collab: ctxOf(a.companyId, "empresa-a", col.userId, "COLLABORATOR", "Colab"),
    other: ctxOf(a.companyId, "empresa-a", other.userId, "COLLABORATOR", "Outro"),
  };
  B = { owner: await ownerCtx(b.companyId, "empresa-b") };
  // Os testes de fluxo usam o colaborador montando orçamentos: libera tudo na empresa A.
  await setCollab(A.owner, { budgets: true, clients: true, projectUpdates: true });
});

async function setCollab(owner: CompanyCtx, collaborator: { budgets: boolean; clients: boolean; projectUpdates: boolean }) {
  const { getSettings, saveBusiness } = await import("@/server/settings");
  const cur = (await getSettings(owner.companyId)).business;
  await saveBusiness(owner, { ...cur, collaborator });
}

async function draftFor(ctx: CompanyCtx, area = 40) {
  const services = await listServices(ctx.companyId);
  const svc = services.find((s) => s.name.startsWith("Parede"))!;
  const kits = await listKits(ctx.companyId);
  const kit = kits.find((k) => k.name === "Parede de drywall — simples 48 mm")!;
  const items = expandKit(area, kit.rules);
  return saveBudget(ctx, { ...SCHED,
    newClient: { name: "Cliente Teste", email: "cli@teste.com", phone: "11999990000" },
    serviceId: svc.id,
    quantity: area,
    items,
    discountPercent: 5,
  });
}

describe("catálogo inicial", () => {
  it("cria serviços, materiais e kits com quantidades proporcionais à área", async () => {
    const kits = await listKits(A.owner.companyId);
    expect(kits.length).toBe(9);
    const kit = kits.find((k) => k.name === "Parede de drywall — simples 48 mm")!;
    const placas = expandKit(40, kit.rules).find((i) => i.name.startsWith("Placa"))!;
    expect(placas.quantity).toBe(39); // 40 m² × 2 faces × 1,05 ÷ 2,16
    const placas100 = expandKit(100, kit.rules).find((i) => i.name.startsWith("Placa"))!;
    expect(placas100.quantity).toBe(98);
  });
});

describe("fluxo do orçamento", () => {
  it("colaborador cria, envia para aprovação, gestor devolve, colaborador corrige, gestor aprova e envia, cliente assina", async () => {
    const { id } = await draftFor(A.collab);
    const b1 = await getBudget(A.collab, id);
    expect(b1!.status).toBe("DRAFT");
    expect(b1!.totalCents).toBeGreaterThan(0);
    expect(b1!.number).toBe(1);

    // colaborador não pode enviar direto ao cliente
    await expect(sendBudget(A.collab, id)).rejects.toThrow(/gestores/);

    await submitForApproval(A.collab, id);
    // colaborador não aprova
    await expect(approveBudget(A.collab, id)).rejects.toThrow();
    await rejectBudget(A.manager, id, "Ajustar desconto");
    expect((await getBudget(A.collab, id))!.status).toBe("REJECTED");

    const services = await listServices(A.owner.companyId);
    const svc = services.find((s) => s.name.startsWith("Parede"))!;
    await saveBudget(A.collab, { ...SCHED, id, clientId: b1!.clientId, serviceId: svc.id, quantity: 40, items: b1!.items, discountPercent: 0 });
    await submitForApproval(A.collab, id);
    await approveBudget(A.manager, id);
    const { token } = await sendBudget(A.manager, id);

    const pub = await getPublicBudget(token);
    expect(pub!.budget.status).toBe("SENT");
    expect(await getPublicBudget(token + "x")).toBeNull();

    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.2.3.4", userAgent: "x" });
    const done = await getBudget(A.manager, id);
    expect(done!.status).toBe("ACCEPTED");
    expect(done!.clientSignedAt).toBeTruthy();
    // virou obra com as etapas do serviço
    const project = await getProject(A.manager, done!.projectId!);
    expect(project!.stages.length).toBe(8);
    // medição já vem concluída: foi feita antes de o cliente fechar
    expect(project!.stages[0].name).toBe("Medição");
    expect(project!.stages[0].done).toBe(true);
    expect(project!.stages.filter((s) => s.done).length).toBe(1);
    // não pode assinar duas vezes
    await expect(signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1", userAgent: "x" })).rejects.toThrow();
  });

  it("colaborador não ultrapassa o desconto máximo", async () => {
    const services = await listServices(A.owner.companyId);
    await expect(
      saveBudget(A.collab, { newClient: { name: "X Y" }, serviceId: services[0].id, quantity: 10, items: [], discountPercent: 30 }),
    ).rejects.toThrow(/Desconto máximo/);
  });

  it("preço vem do catálogo, não do navegador", async () => {
    const services = await listServices(A.owner.companyId);
    const mats = await listMaterials(A.owner.companyId);
    const { id } = await saveBudget(A.collab, { ...SCHED,
      newClient: { name: "Malicioso" },
      serviceId: services[0].id,
      quantity: 10,
      items: [{ materialId: mats[0].id, name: "barato", unitLabel: "x", quantity: 10, unitPriceCents: 1 }],
    });
    const b = await getBudget(A.collab, id);
    expect(b!.items[0].unitPriceCents).toBe(mats[0].priceCents);
    expect(b!.unitPriceCents).toBe(services[0].priceCents);
  });

  it("reabrir invalida o link e mudanças após envio bloqueiam a assinatura", async () => {
    const { id } = await draftFor(A.manager, 20);
    const { token } = await sendBudget(A.manager, id);
    await reopenBudget(A.manager, id);
    expect(await getPublicBudget(token)).toBeNull();
    const { token: t2 } = await sendBudget(A.manager, id);
    await declineBudget(t2, "Achei caro");
    expect((await getBudget(A.manager, id))!.status).toBe("DECLINED");
    const copy = await duplicateBudget(A.manager, id);
    expect((await getBudget(A.manager, copy.id))!.status).toBe("DRAFT");
  });
});

describe("visibilidade e isolamento", () => {
  it("colaborador vê só os seus; gestor vê a equipe; outro colaborador não vê", async () => {
    const { id } = await draftFor(A.collab, 15);
    expect(await getBudget(A.other, id)).toBeNull();
    expect(await getBudget(A.manager, id)).not.toBeNull();
    expect(await getBudget(A.owner, id)).not.toBeNull();
    const otherList = await listBudgets(A.other);
    expect(otherList.rows.length).toBe(0);
    await expect(submitForApproval(A.other, id)).rejects.toThrow(/não encontrado/);
  });

  it("empresa B não enxerga nada da empresa A", async () => {
    const list = await listBudgets(A.owner);
    expect(list.rows.length).toBeGreaterThan(0);
    for (const r of list.rows) expect(await getBudget(B.owner, r.id)).toBeNull();
    expect((await listBudgets(B.owner)).rows.length).toBe(0);
    expect((await listProjects(B.owner)).length).toBe(0);
    // não consegue usar serviço/material/cliente de outra empresa
    const servicesA = await listServices(A.owner.companyId);
    await expect(saveBudget(B.owner, { newClient: { name: "Z Z" }, serviceId: servicesA[0].id, quantity: 1 })).rejects.toThrow(/Serviço inválido/);
    const budgetA = list.rows[0];
    const full = await getBudget(A.owner, budgetA.id);
    const servicesB = await listServices(B.owner.companyId);
    await expect(saveBudget(B.owner, { clientId: full!.clientId, serviceId: servicesB[0].id, quantity: 1 })).rejects.toThrow(/Cliente inválido/);
    await expect(approveBudget(B.owner, budgetA.id)).rejects.toThrow(/não encontrado/);
  });

  it("numeração é independente por empresa", async () => {
    const services = await listServices(B.owner.companyId);
    const { id } = await saveBudget(B.owner, { ...SCHED, newClient: { name: "Cliente B" }, serviceId: services[0].id, quantity: 5 });
    expect((await getBudget(B.owner, id))!.number).toBe(1);
  });
});

describe("pedido pelo site e números do painel", () => {
  it("pedido do site aparece para o gestor e conta nas estatísticas", async () => {
    const services = await listServices(A.owner.companyId);
    await createPublicRequest(A.owner.companyId, { name: "Maria", phone: "(11) 98888-7777", serviceId: services[0].id, unknownQuantity: true, message: "Quero forro na sala" });
    const mgr = await listBudgets(A.manager, { status: "REQUEST" });
    expect(mgr.rows.length).toBe(1);
    expect((await listBudgets(A.collab, { status: "REQUEST" })).rows.length).toBe(0);
    const stats = await getStats(A.owner);
    const listed = await listBudgets(A.owner);
    expect(stats.all.count).toBe(listed.rows.length);
    expect(stats.won.count).toBe(1);
    expect(stats.requests).toBe(1);
    expect(stats.conversion).toBeCloseTo(0.5); // 1 aceito, 1 recusado
  });
});

describe("listagens com contagens", () => {
  it("contagens por subconsulta estão corretas", async () => {
    const clients = await listClients(A.owner);
    const total = clients.reduce((s, c) => s + c.budgets, 0);
    expect(total).toBe((await getStats(A.owner)).all.count);
    const projects = await listProjects(A.owner);
    expect(projects[0].total).toBe(8);
    expect(projects[0].done).toBe(1);
    const companies = await listCompanies();
    expect(companies.find((c) => c.slug === "empresa-a")!.users).toBe(4);
    expect(companies.find((c) => c.slug === "empresa-a")!.owner).toBe("dono@a.com");
    const team = await listTeam(A.owner.companyId);
    expect(team.find((t) => t.name === "Colab")!.managerName).toBe("Gestor");
  });
});

describe("departamentos e matrícula", () => {
  it("empresa nova já vem com departamentos e o dono com matrícula 0001", async () => {
    const depts = await listDepartments(A.owner.companyId);
    expect(depts.map((d) => d.name)).toEqual(["Administrativo", "Comercial", "Financeiro", "RH", "Obras"]);
    const team = await listTeam(A.owner.companyId);
    expect(team.find((t) => t.role === "OWNER")!.employeeCode).toBe("0001");
    expect(team.find((t) => t.role === "OWNER")!.departmentName).toBe("Administrativo");
    // gestor, colab e outro receberam 0002..0004 automaticamente
    expect(team.map((t) => t.employeeCode).sort()).toEqual(["0001", "0002", "0003", "0004"]);
  });

  it("matrícula repetida é recusada e departamento de outra empresa também", async () => {
    const depts = await listDepartments(A.owner.companyId);
    const obras = depts.find((d) => d.name === "Obras")!;
    const r = await createMember2(A.owner, { name: "Pedro Obra", email: "pedro@a.com", role: "COLLABORATOR", departmentId: obras.id, employeeCode: "OB-10", jobTitle: "Encarregado" });
    expect(r.employeeCode).toBe("OB-10");
    await expect(createMember2(A.owner, { name: "Outro", email: "x2@a.com", role: "COLLABORATOR", employeeCode: "OB-10" })).rejects.toThrow(/já está em uso/);
    const deptsB = await listDepartments(B.owner.companyId);
    await expect(createMember2(A.owner, { name: "Outro", email: "x3@a.com", role: "COLLABORATOR", departmentId: deptsB[0].id })).rejects.toThrow(/Departamento inválido/);
    // próxima automática continua numérica
    const auto = await createMember2(A.owner, { name: "Auto", email: "auto@a.com", role: "COLLABORATOR" });
    expect(auto.employeeCode).toBe("0005");
    await updateMember(A.owner, r.userId, { name: "Pedro Obra", role: "COLLABORATOR", departmentId: null, employeeCode: "OB-11", active: true });
    const team = await listTeam(A.owner.companyId);
    expect(team.find((t) => t.userId === r.userId)!.employeeCode).toBe("OB-11");
  });

  it("criar, renomear e excluir departamento (pessoas ficam sem departamento)", async () => {
    await saveDepartment(A.owner, { name: "Compras" });
    await expect(saveDepartment(A.owner, { name: "compras" })).rejects.toThrow(/Já existe/);
    let depts = await listDepartments(A.owner.companyId);
    const obras = depts.find((d) => d.name === "Obras")!;
    const m = await createMember2(A.owner, { name: "Zé", email: "ze@a.com", role: "COLLABORATOR", departmentId: obras.id });
    await deleteDepartment(A.owner, obras.id);
    await deleteDepartment(B.owner, depts.find((d) => d.name === "RH")!.id); // outra empresa não apaga
    depts = await listDepartments(A.owner.companyId);
    expect(depts.some((d) => d.name === "RH")).toBe(true);
    const team = await listTeam(A.owner.companyId);
    expect(team.find((t) => t.userId === m.userId)!.departmentId).toBeNull();
  });
});

describe("materiais por código (SKU)", () => {
  it("catálogo inicial tem códigos e a planilha atualiza pelo código, inclusive o nome", async () => {
    const mats = await listMaterials(A.owner.companyId);
    expect(mats.every((m) => /^MAT-\d{4}$/.test(m.sku))).toBe(true);
    const placa = mats.find((m) => m.name.startsWith("Placa de drywall ST"))!;
    const csv = [
      "sku;nome;categoria;unidade_base;qtd_por_embalagem;embalagem;preco;ativo",
      `${placa.sku};Placa ST renomeada;Placas;m2;2,16;Placa (2,16 m²);49,90;sim`,
      "NOVO-1;Material novo com código;Geral;un;1;un;10,00;sim",
      ";Material sem código;Geral;un;1;un;5,00;sim",
    ].join("\n");
    const r = await importMaterialsCsv(A.owner, csv);
    expect(r).toMatchObject({ created: 2, updated: 1 });
    const after = await listMaterials(A.owner.companyId);
    const p2 = after.find((m) => m.id === placa.id)!;
    expect(p2.name).toBe("Placa ST renomeada");
    expect(p2.priceCents).toBe(4990);
    expect(after.find((m) => m.sku === "NOVO-1")).toBeTruthy();
    expect(after.find((m) => m.name === "Material sem código")!.sku).toBe(`MAT-${String(mats.length + 1).padStart(4, "0")}`);
    // mesmo nome de outro material NÃO atualiza (só o código manda)
    await importMaterialRows(A.owner, [["sku", "nome", "preco"], ["", "Placa ST renomeada", "1,00"]]);
    expect((await listMaterials(A.owner.companyId)).find((m) => m.id === placa.id)!.priceCents).toBe(4990);
  });

  it("código repetido é recusado e planilha sem coluna sku dá erro claro", async () => {
    const mats = await listMaterials(A.owner.companyId);
    await expect(saveMaterial(A.owner, { sku: mats[0].sku.toLowerCase(), name: "Dup", packageSize: 1, packageLabel: "un", priceCents: 1 })).rejects.toThrow(/já é usado/);
    await expect(importMaterialRows(A.owner, [["nome", "preco"], ["x", "1"]])).rejects.toThrow(/coluna sku/);
  });

  it("Excel exportado volta na importação", async () => {
    const exp = await buildExport(A.owner, "materiais");
    const buf = await toXlsx("Materiais", exp.columns, exp.rows);
    const rows = await readXlsx(buf);
    expect(rows[0][0]).toBe("sku");
    const r = await importMaterialRows(A.owner, rows);
    expect(r.created).toBe(0);
    expect(r.updated).toBe(exp.rows.length);
    expect(r.errors).toEqual([]);
  });
});

describe("cancelamento de obra", () => {
  it("exige justificativa, registra quem cancelou e limpa ao reativar", async () => {
    const [proj] = await listProjects(A.owner);
    const full = await getProject(A.manager, proj.id);
    const base = { name: full!.name, responsibleId: full!.responsibleId, startDate: null, endDate: null, notes: "", stages: full!.stages.map((s) => ({ id: s.id, name: s.name, description: s.description, done: s.done })) };
    await expect(updateProject(A.manager, proj.id, { ...base, status: "CANCELLED" })).rejects.toThrow(/justificativa/);
    await expect(updateProject(A.manager, proj.id, { ...base, status: "CANCELLED", cancelReason: "curto" })).rejects.toThrow(/justificativa/);
    await expect(updateProject(A.collab, proj.id, { ...base, status: "CANCELLED", cancelReason: "Cliente desistiu da obra" })).rejects.toThrow(/gestores/);
    await updateProject(A.manager, proj.id, { ...base, status: "CANCELLED", cancelReason: "Cliente desistiu da obra por mudança" });
    const c = await getProject(A.manager, proj.id);
    expect(c!.status).toBe("CANCELLED");
    expect(c!.cancelReason).toBe("Cliente desistiu da obra por mudança");
    expect(c!.cancelledByName).toBe("Gestor");
    await updateProject(A.manager, proj.id, { ...base, status: "IN_PROGRESS" });
    expect((await getProject(A.manager, proj.id))!.cancelReason).toBeNull();
  });
});

describe("exportações e desempenho", () => {
  it("exporta clientes e orçamentos respeitando a visibilidade", async () => {
    const all = await buildExport(A.owner, "orcamentos");
    const mine = await buildExport(A.other, "orcamentos");
    expect(all.rows.length).toBeGreaterThan(0);
    expect(mine.rows.length).toBe(0);
    const csv = toCsv((await buildExport(A.owner, "clientes")).columns, (await buildExport(A.owner, "clientes")).rows);
    expect(csv.split("\r\n")[0]).toContain("Nome;Telefone;E-mail");
    expect((await buildExport(B.owner, "clientes")).rows.every((r) => r[0] !== "Cliente Teste")).toBe(true);
  });

  it("protege contra fórmula maliciosa no CSV", () => {
    expect(toCsv([{ header: "x" }], [["=HYPERLINK(1)"]])).toContain("'=HYPERLINK(1)");
  });

  it("desempenho: dono vê todos, gestor vê a equipe, números batem com o painel", async () => {
    const owner = await getPerformance(A.owner);
    const mgr = await getPerformance(A.manager);
    expect(owner.people.length).toBeGreaterThan(mgr.people.length);
    expect(mgr.people.every((p) => p.userId === A.manager.userId || p.managerUserId === A.manager.userId)).toBe(true);
    const colab = owner.people.find((p) => p.userId === A.collab.userId)!;
    expect(colab.won).toBe(1);
    expect(colab.avgDaysToClose).not.toBeNull();
    const team = owner.teams.find((t) => t.userId === A.manager.userId)!;
    expect(team.won).toBeGreaterThanOrEqual(colab.won);
    expect(team.teamSize).toBe(1);
  });
});

describe("esqueci minha senha", () => {
  it("cria pedido só para e-mail existente e o link vale uma vez", async () => {
    await requestPasswordReset("ninguem@nao-existe.com");
    await requestPasswordReset("GESTOR@a.com");
    const rows = await db.select().from(schema.passwordResets);
    expect(rows.length).toBe(1);
    // simula o link recebido por e-mail
    const token = "t".repeat(43);
    await db.insert(schema.passwordResets).values({ tokenHash: createHash("sha256").update(token).digest("hex"), userId: A.manager.userId, expiresAt: new Date(Date.now() + 3600_000) });
    expect(await checkResetToken(token)).toMatchObject({ email: "gestor@a.com" });
    await expect(completePasswordReset(token, { password: "curta", confirm: "curta" })).rejects.toThrow();
    await completePasswordReset(token, { password: "NovaSenha123", confirm: "NovaSenha123" });
    const [u] = await db.select().from(schema.users).where(eq(schema.users.id, A.manager.userId));
    expect(await verifyPassword("NovaSenha123", u.passwordHash)).toBe(true);
    expect(await checkResetToken(token)).toBeNull();
    await expect(completePasswordReset(token, { password: "OutraSenha123", confirm: "OutraSenha123" })).rejects.toThrow(/expirou/);
  });

  it("link vencido não funciona", async () => {
    const token = "v".repeat(43);
    await db.insert(schema.passwordResets).values({ tokenHash: createHash("sha256").update(token).digest("hex"), userId: A.collab.userId, expiresAt: new Date(Date.now() - 1000) });
    expect(await checkResetToken(token)).toBeNull();
  });
});

describe("visualização da proposta e vencimentos", () => {
  it("conta a abertura pelo cliente, ignora a própria empresa e lista o que vence", async () => {
    const services = await listServices(A.owner.companyId);
    const { id } = await saveBudget(A.manager, { ...SCHED, newClient: { name: "Cliente Visto", phone: "11988887777" }, serviceId: services[0].id, quantity: 10, validityDays: 2 });
    const { token } = await sendBudget(A.manager, id);
    await recordProposalView(token, A.owner.companyId); // alguém da empresa abrindo
    expect((await getBudget(A.manager, id))!.viewCount).toBe(0);
    await recordProposalView(token, null);
    await recordProposalView(token, null); // logo em seguida: conta uma vez
    const b = await getBudget(A.manager, id);
    expect(b!.viewCount).toBe(1);
    expect(b!.viewedAt).toBeTruthy();
    expect(b!.events.some((e) => e.type === "viewed")).toBe(true);
    const soon = await listExpiringSoon(A.manager, 3);
    expect(soon.some((s) => s.id === id)).toBe(true);
    expect((await listExpiringSoon(A.other, 3)).length).toBe(0);
  });
});

describe("primeiros passos", () => {
  it("mostra o que falta para a empresa", async () => {
    const steps = await getOnboarding(B.owner.companyId);
    expect(steps.length).toBe(6); // empresa B não tem site: sem o passo das fotos
    expect(steps.find((s) => s.key === "logo")!.done).toBe(false);
    const stepsA = await getOnboarding(A.owner.companyId);
    expect(stepsA.find((s) => s.key === "equipe")!.done).toBe(true);
    expect(stepsA.find((s) => s.key === "proposta")!.done).toBe(true);
  });
});


describe("telefone e documento formatados", () => {
  it("salva cliente com telefone e CPF formatados e recusa CPF inválido", async () => {
    const services = await listServices(A.owner.companyId);
    const { id } = await saveBudget(A.owner, { newClient: { name: "Formatado", phone: "11987654321", document: "52998224725" }, serviceId: services[0].id, quantity: 5 });
    const bud = await getBudget(A.owner, id);
    expect(bud!.client!.phone).toBe("(11) 98765-4321");
    expect(bud!.client!.document).toBe("529.982.247-25");
    await expect(saveBudget(A.owner, { newClient: { name: "Errado", document: "12345678900" }, serviceId: services[0].id, quantity: 5 })).rejects.toThrow(/inválido/);
    await expect(saveBudget(A.owner, { newClient: { name: "Sem DDD", phone: "98765-4321" }, serviceId: services[0].id, quantity: 5 })).rejects.toThrow(/DDD/);
  });
});

describe("material por conta do cliente", () => {
  it("lista fica fora do total e o modo vai para a proposta", async () => {
    const services = await listServices(A.owner.companyId);
    const svc = services.find((s) => s.name.startsWith("Parede"))!;
    const kit = (await listKits(A.owner.companyId)).find((k) => k.name === "Parede de drywall — simples 48 mm")!;
    const items = expandKit(20, kit.rules);
    const { id } = await saveBudget(A.owner, { ...SCHED, newClient: { name: "Compra Material" }, serviceId: svc.id, quantity: 20, items, materialsMode: "CLIENT", materialsShowPrices: false });
    const bud = await getBudget(A.owner, id);
    expect(bud!.materialsMode).toBe("CLIENT");
    expect(bud!.materialsShowPrices).toBe(false);
    expect(bud!.materialsCents).toBeGreaterThan(0);
    expect(bud!.totalCents).toBe(bud!.serviceCents);
    // assinatura continua válida com o modo no conteúdo
    const { token } = await sendBudget(A.owner, id);
    await signBudget(token, { name: "Compra Material", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const dup = await duplicateBudget(A.owner, id);
    const copy = await getBudget(A.owner, dup.id);
    expect(copy!.materialsMode).toBe("CLIENT");
    expect(copy!.viewCount).toBe(0);
  });
});

describe("acompanhamento da obra", () => {
  it("link do cliente com etapas e fotos, que expira depois de concluída", async () => {
    const { getPublicTracking, addPhoto, photoForToken, photoForCompany, regenerateTrackToken, deletePhoto } = await import("@/server/tracking");
    const sharp = (await import("sharp")).default;
    const { id } = await draftFor(A.manager, 15);
    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const bud = await getBudget(A.manager, id);
    const proj = await getProject(A.manager, bud!.projectId!);
    expect(proj!.trackToken).toMatch(/^[A-Za-z0-9_-]{24}$/);
    const t = proj!.trackToken!;

    let pub = await getPublicTracking(t);
    expect(pub!.open).toBe(true);
    expect(pub!.open && pub!.stages.length).toBeGreaterThan(0);

    // foto (com rotação e conversão para WebP)
    const jpg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#c0a080" } }).jpeg().toBuffer();
    const file = new File([new Uint8Array(jpg)], "obra.jpg", { type: "image/jpeg" });
    const stageId = proj!.stages[1].id;
    const photo = await addPhoto(A.manager, { projectId: proj!.id, stageId, caption: "Estrutura" }, file);
    const full = await photoForToken(t, photo.id, false);
    const meta = await sharp(full!.data).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
    expect(await photoForCompany(B.owner, photo.id, true)).toBeNull();
    // colaborador que não é responsável não envia foto
    await expect(addPhoto(A.other, { projectId: proj!.id }, file)).rejects.toThrow();

    // editar a obra mantém a foto ligada à etapa
    await updateProject(A.manager, proj!.id, {
      name: proj!.name, status: "IN_PROGRESS", responsibleId: proj!.responsibleId, startDate: null, endDate: null, notes: "",
      stages: proj!.stages.map((s) => ({ id: s.id, name: s.name + "!", description: s.description, done: s.done })),
    });
    pub = await getPublicTracking(t);
    expect(pub!.open && pub!.photos[0].stageId).toBe(stageId);

    // concluída: continua aberto pelo prazo; depois expira e as fotos param de abrir pelo link
    await updateProject(A.manager, proj!.id, {
      name: proj!.name, status: "DONE", responsibleId: proj!.responsibleId, startDate: null, endDate: null, notes: "",
      stages: proj!.stages.map((s) => ({ id: s.id, name: s.name, description: s.description, done: true })),
    });
    pub = await getPublicTracking(t);
    expect(pub!.open).toBe(true);
    expect(pub!.state.closesAt).toBeTruthy();
    await db.update(schema.projects).set({ finishedAt: new Date(Date.now() - 40 * 86400_000) }).where(eq(schema.projects.id, proj!.id));
    pub = await getPublicTracking(t);
    expect(pub!.open).toBe(false);
    expect(await photoForToken(t, photo.id, true)).toBeNull();
    expect(await photoForCompany(A.manager, photo.id, true)).not.toBeNull();

    // trocar o link invalida o antigo
    await regenerateTrackToken(A.manager, proj!.id);
    expect(await getPublicTracking(t)).toBeNull();
    await deletePhoto(A.manager, proj!.id, photo.id);
    expect(await photoForCompany(A.manager, photo.id, true)).toBeNull();
  });
});

describe("margem, frete, prazo e agenda", () => {
  it("margem sobre materiais, frete no total e prazo obrigatório para enviar", async () => {
    const { saveBusiness } = await import("@/server/settings");
    const { getSettings } = await import("@/server/settings");
    const cur = (await getSettings(A.owner.companyId)).business;
    await saveBusiness(A.owner, { ...cur, materialsMarkupPercent: 20, freightPerKm: 2.5, freightRoundTrip: true, maxConcurrentProjects: 1, address: { zip: "01310-100", number: "1000" } });
    const services = await listServices(A.owner.companyId);
    const svc = services.find((s) => s.name.startsWith("Parede"))!;
    const kit = (await listKits(A.owner.companyId)).find((k) => k.name === "Parede de drywall — simples 48 mm")!;
    const items = expandKit(10, kit.rules);
    const costTotal = items.reduce((s, i) => s + Math.round(i.quantity * i.unitPriceCents), 0);
    // sem prazo: salva, mas não envia
    const { id } = await saveBudget(A.owner, { newClient: { name: "Cliente Margem" }, serviceId: svc.id, quantity: 10, items, freightCents: 5000, freightKm: 10 });
    let bud = await getBudget(A.owner, id);
    expect(bud!.materialsMarkupPercent).toBe(20);
    expect(bud!.items[0].costCents).toBe(items[0].unitPriceCents);
    expect(bud!.items[0].unitPriceCents).toBe(Math.round(items[0].unitPriceCents * 1.2));
    expect(bud!.freightCents).toBe(5000);
    expect(bud!.totalCents).toBe(bud!.serviceCents + bud!.materialsCents + 5000);
    expect(bud!.materialsCents).toBeGreaterThan(costTotal);
    await expect(sendBudget(A.owner, id)).rejects.toThrow(/início e o término/);
    // colaborador não baixa a margem
    await expect(saveBudget(A.collab, { ...SCHED, newClient: { name: "Margem baixa" }, serviceId: svc.id, quantity: 10, items, materialsMarkupPercent: 5 })).rejects.toThrow(/margem/i);
    // término antes do início
    await expect(saveBudget(A.owner, { newClient: { name: "Datas" }, serviceId: svc.id, quantity: 10, startDate: "2027-02-10", endDate: "2027-02-01" })).rejects.toThrow(/término/);

    await saveBudget(A.owner, { id, clientId: bud!.clientId, serviceId: svc.id, quantity: 10, items, freightCents: 5000, startDate: "2027-03-01", endDate: "2027-03-12", workDays: [1, 2, 3, 4, 5, 6], workStart: "09:00", workEnd: "17:00", siteType: "Apartamento", siteNotes: "Elevador de serviço" });
    const { token } = await sendBudget(A.owner, id);
    await signBudget(token, { name: "Cliente Margem", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    bud = await getBudget(A.owner, id);
    const proj = await getProject(A.owner, bud!.projectId!);
    expect(proj!.startDate).toBe("2027-03-01");
    expect(proj!.workDays).toEqual([1, 2, 3, 4, 5, 6]);
    expect(proj!.siteType).toBe("Apartamento");

    // agenda: outra proposta no mesmo período passa do limite (1 obra por dia)
    const { checkPeriod, loadAgenda } = await import("@/server/agenda");
    const r = await checkPeriod(A.owner, { startDate: "2027-03-08", endDate: "2027-03-09", workDays: [1, 2] });
    expect(r!.full).toBe(2);
    const free = await checkPeriod(A.owner, { startDate: "2027-03-13", endDate: "2027-03-14", workDays: [0] });
    expect(free!.full).toBe(0);
    const { byDay } = await loadAgenda(A.owner.companyId, "2027-03-01", "2027-03-31");
    expect(byDay.get("2027-03-06")?.length).toBe(1); // sábado é dia de trabalho
    expect(byDay.get("2027-03-07")).toBeUndefined(); // domingo não
    // B não vê a agenda de A
    const other = await loadAgenda(B.owner.companyId, "2027-03-01", "2027-03-31");
    expect(other.items.length).toBe(0);
  });

  it("distância para o frete (serviços externos simulados)", async () => {
    const { distanceKm } = await import("@/server/geo");
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      const u = String(url);
      const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
      if (u.includes("viacep")) return json(u.includes("01310100") ? { logradouro: "Avenida Paulista", localidade: "São Paulo", uf: "SP" } : { logradouro: "Rua Augusta", localidade: "São Paulo", uf: "SP" });
      if (u.includes("nominatim")) return json([u.includes("Paulista") ? { lat: "-23.5614", lon: "-46.6559", display_name: "Paulista" } : { lat: "-23.5534", lon: "-46.6588", display_name: "Augusta" }]);
      if (u.includes("osrm")) return json({ code: "Ok", routes: [{ distance: 2345 }] });
      return new Response("{}", { status: 404 });
    }) as typeof fetch;
    try {
      const r = await distanceKm({ zip: "01310-100", number: "1000" }, { zip: "01305-000", number: "50" });
      expect(r).toMatchObject({ ok: true, km: 2.3, method: "rota" });
    } finally {
      globalThis.fetch = real;
    }
  });

  it("tirante do catálogo é por unidade", async () => {
    const mats = await listMaterials(A.owner.companyId);
    const t = mats.find((m) => m.name.startsWith("Arame galvanizado"))!;
    expect(t.baseUnit).toBe("un");
    expect(t.packageLabel).toBe("Unidade");
  });
});

describe("obra pausada, exclusão e recusados", () => {
  it("pausa e retoma a obra; pausada não conta na agenda", async () => {
    const { setProjectPaused } = await import("@/server/clients-projects");
    const { checkPeriod } = await import("@/server/agenda");
    const { id } = await draftFor(A.manager, 12);
    await saveBudget(A.manager, { id, clientId: (await getBudget(A.manager, id))!.clientId, serviceId: (await getBudget(A.manager, id))!.serviceId!, quantity: 12, startDate: "2027-05-03", endDate: "2027-05-07" });
    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const pid = (await getBudget(A.manager, id))!.projectId!;
    expect((await checkPeriod(A.owner, { startDate: "2027-05-03", endDate: "2027-05-07", workDays: [1, 2, 3, 4, 5] }))!.busy + (await checkPeriod(A.owner, { startDate: "2027-05-03", endDate: "2027-05-07", workDays: [1, 2, 3, 4, 5] }))!.full).toBe(5);
    await expect(setProjectPaused(A.collab, pid, true)).rejects.toThrow(/gestores/);
    await setProjectPaused(A.manager, pid, true, "Aguardando liberação do condomínio");
    let proj = await getProject(A.manager, pid);
    expect(proj!.status).toBe("PAUSED");
    expect(proj!.pauseReason).toMatch(/condomínio/);
    const free = await checkPeriod(A.owner, { startDate: "2027-05-03", endDate: "2027-05-07", workDays: [1, 2, 3, 4, 5] });
    expect(free!.busy + free!.full).toBe(0);
    const { getPublicTracking } = await import("@/server/tracking");
    const pub = await getPublicTracking(proj!.trackToken!);
    expect(pub!.open && pub!.status).toBe("PAUSED");
    expect(JSON.stringify(pub)).not.toMatch(/condomínio/);
    await setProjectPaused(A.manager, pid, false);
    proj = await getProject(A.manager, pid);
    expect(proj!.status).toBe("IN_PROGRESS");
    expect(proj!.pausedAt).toBeNull();
  });

  it("só o dono exclui orçamento; a obra vai junto e fica no histórico", async () => {
    const { deleteBudget } = await import("@/server/budgets");
    const { id } = await draftFor(A.manager, 8);
    await expect(deleteBudget(A.manager, id)).rejects.toThrow(/administrador/);
    await expect(deleteBudget(B.owner, id)).rejects.toThrow(/não encontrado/);
    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const pid = (await getBudget(A.owner, id))!.projectId!;
    await deleteBudget(A.owner, id);
    expect(await getBudget(A.owner, id)).toBeNull();
    expect(await getProject(A.owner, pid)).toBeNull(); // a obra vai junto
    const { listDeletedBudgets } = await import("@/server/budgets");
    const hist = await listDeletedBudgets(A.owner);
    expect((hist[0].meta as { project: unknown }).project).toBeTruthy();
    expect(await listDeletedBudgets(A.manager)).toEqual([]);
  });

  it("painel conta os recusados com percentual", async () => {
    const before = await getStats(A.owner);
    const { id } = await draftFor(A.owner, 5);
    const { token } = await sendBudget(A.owner, id);
    await declineBudget(token, "Achei caro");
    const after = await getStats(A.owner);
    expect(after.declined.count).toBe(before.declined.count + 1);
    expect(after.declineRate).toBeGreaterThan(0);
    expect(after.declineRate).toBeLessThanOrEqual(1);
  });

  it("saída do material: mesmo endereço da empresa ou outro", async () => {
    const { parseBusiness, materialOriginOf } = await import("@/lib/site-schema");
    const b1 = parseBusiness({ address: { zip: "01310-100", number: "1000" } });
    expect(materialOriginOf(b1).zip).toBe("01310-100");
    const b2 = parseBusiness({ address: { zip: "01310-100", number: "1000" }, materialOrigin: { sameAsCompany: false, zip: "06454-000", number: "10" } });
    expect(materialOriginOf(b2).zip).toBe("06454-000");
  });
});


describe("permissões do colaborador", () => {
  it("padrão: sem orçamentos, sem clientes e sem atualizar etapas; a empresa pode liberar", async () => {
    const { getSettings } = await import("@/server/settings");
    const { setProjectPaused: _p, toggleStage } = await import("@/server/clients-projects");
    const { parseBusiness } = await import("@/lib/site-schema");
    expect(parseBusiness({}).collaborator).toEqual({ budgets: false, clients: false, projectUpdates: false });
    // obra com o colaborador como responsável
    const { id } = await draftFor(A.manager, 6);
    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const pid = (await getBudget(A.manager, id))!.projectId!;
    const proj = await getProject(A.manager, pid);
    await updateProject(A.manager, pid, {
      name: proj!.name, status: "IN_PROGRESS", responsibleId: A.collab.userId, startDate: null, endDate: null, notes: "",
      stages: proj!.stages.map((s) => ({ id: s.id, name: s.name, description: s.description, done: s.done })),
    });

    await setCollab(A.owner, { budgets: false, clients: false, projectUpdates: false });
    expect((await getSettings(A.owner.companyId)).business.collaborator.budgets).toBe(false);
    const services = await listServices(A.owner.companyId);
    await expect(saveBudget(A.collab, { ...SCHED, newClient: { name: "Sem permissão" }, serviceId: services[0].id, quantity: 3 })).rejects.toThrow(/gestor/);
    expect((await listBudgets(A.collab, {})).rows.length).toBe(0);
    await expect(listClients(A.collab)).rejects.toThrow(/clientes/);
    const p2 = await getProject(A.collab, pid);
    expect(p2).not.toBeNull(); // continua vendo a obra dele
    await expect(toggleStage(A.collab, pid, p2!.stages[1].id, true)).rejects.toThrow(/gestor/);
    const { addPhoto } = await import("@/server/tracking");
    await expect(addPhoto(A.collab, { projectId: pid }, new File([new Uint8Array([1])], "x.jpg"))).rejects.toThrow(/gestor/);
    // gestor continua podendo tudo
    await toggleStage(A.manager, pid, p2!.stages[1].id, true);

    await setCollab(A.owner, { budgets: true, clients: true, projectUpdates: true });
    await toggleStage(A.collab, pid, p2!.stages[2].id, true);
    expect((await listClients(A.collab)).length).toBeGreaterThan(0);
  });
});

describe("planos e chamados", () => {
  it("plano limita usuários e recursos; extras ampliam", async () => {
    const { updateBilling } = await import("@/server/platform");
    const { companyPlan, activeUsers } = await import("@/server/plan");
    const root = { userId: A.owner.userId };
    const used = await activeUsers(B.owner.companyId);
    await updateBilling(root, B.owner.companyId, { plan: "ESSENCIAL", extraUsers: 0, paidUntil: "2027-01-10", billingNote: "Pix dia 10" });
    let plan = await companyPlan(B.owner.companyId);
    expect(plan.limit).toBe(3);
    expect(plan.features.projects).toBe(false);
    await expect(createMember(B.owner, { name: "Gestor B", email: "gestorb@b.com", role: "MANAGER" })).rejects.toThrow(/Profissional/);
    for (let i = used; i < 3; i++) await createMember(B.owner, { name: `Pessoa ${i}`, email: `p${i}@b.com`, role: "COLLABORATOR" });
    await expect(createMember(B.owner, { name: "Sobrou", email: "sobrou@b.com", role: "COLLABORATOR" })).rejects.toThrow(/até 3 usuários/);
    await updateBilling(root, B.owner.companyId, { plan: "ESSENCIAL", extraUsers: 5, paidUntil: "", billingNote: "" });
    plan = await companyPlan(B.owner.companyId);
    expect(plan.limit).toBe(8);
    await createMember(B.owner, { name: "Cabe agora", email: "cabe@b.com", role: "COLLABORATOR" });
    await updateBilling(root, B.owner.companyId, { plan: "PROFISSIONAL", extraUsers: 0, paidUntil: "", billingNote: "" });
  });

  it("chamado: empresa abre, plataforma responde, cada lado vê o não lido", async () => {
    const S = await import("@/server/support");
    const { id } = await S.createTicket(A.collab, { category: "ERRO", subject: "Link não abre", body: "Cliente diz que o link da proposta não abre no iPhone.", context: "Tela: /app/orcamentos" });
    expect(await S.unreadForPlatform()).toBeGreaterThan(0);
    // outro colaborador não vê; o dono vê
    expect(await S.getCompanyTicket(A.other, id)).toBeNull();
    expect(await S.getCompanyTicket(A.owner, id)).not.toBeNull();
    expect(await S.getCompanyTicket(B.owner, id)).toBeNull();
    const p = await S.getPlatformTicket(id);
    expect(p!.messages[0].context).toMatch(/orcamentos/);
    await S.replyAsPlatform({ userId: A.owner.userId, name: "Root" }, id, { body: "Já corrigimos, pode testar?", status: "EM_ANDAMENTO" });
    expect(await S.unreadForCompany(A.owner.companyId)).toBeGreaterThan(0);
    const seen = await S.getCompanyTicket(A.collab, id);
    expect(seen!.messages.length).toBe(2);
    expect(await S.unreadForCompany(A.owner.companyId)).toBe(0);
    await S.closeAsCompany(A.collab, id);
    await S.replyAsCompany(A.collab, id, { body: "Voltou a acontecer." });
    const again = await S.getPlatformTicket(id);
    expect(again!.ticket.status).toBe("ABERTO");
  });
});

describe("excluir obra", () => {
  it("só o administrador exclui a obra; fica no histórico", async () => {
    const { deleteProject } = await import("@/server/clients-projects");
    const { listDeletedBudgets } = await import("@/server/budgets");
    const { id } = await draftFor(A.manager, 4);
    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Teste", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const pid = (await getBudget(A.manager, id))!.projectId!;
    await expect(deleteProject(A.manager, pid)).rejects.toThrow(/administrador/);
    await deleteProject(A.owner, pid);
    expect(await getProject(A.owner, pid)).toBeNull();
    const hist = await listDeletedBudgets(A.owner);
    expect(hist.some((h) => h.action === "project.delete")).toBe(true);
  });
});

describe("vários serviços no mesmo orçamento", () => {
  it("soma os serviços, mostra cada um na proposta e junta as etapas na obra", async () => {
    const services = await listServices(A.owner.companyId);
    const parede = services.find((s) => s.name.startsWith("Parede"))!;
    const forro = services.find((s) => s.name.toLowerCase().includes("forro"))!;
    expect(forro).toBeTruthy();
    const { id } = await saveBudget(A.manager, { ...SCHED,
      newClient: { name: "Cliente Dois Serviços", email: "dois@teste.com" },
      services: [{ serviceId: parede.id, quantity: 18 }, { serviceId: forro.id, quantity: 12 }],
      items: [],
    });
    const bud = (await getBudget(A.manager, id))!;
    expect(bud.services.map((s) => s.name)).toEqual([parede.name, forro.name]);
    expect(bud.serviceCount).toBe(2);
    expect(bud.serviceName).toBe(`${parede.name} + ${forro.name}`);
    expect(bud.serviceCents).toBe(Math.round(18 * parede.priceCents) + Math.round(12 * forro.priceCents));
    expect(bud.totalCents).toBe(bud.serviceCents);

    // quantidade zerada em qualquer linha não passa
    await expect(saveBudget(A.manager, { ...SCHED, id, clientId: bud.clientId, services: [{ serviceId: parede.id, quantity: 18 }, { serviceId: forro.id, quantity: 0 }] })).rejects.toThrow(/quantidade/);

    const { token } = await sendBudget(A.manager, id);
    await signBudget(token, { name: "Cliente Dois Serviços", signature: SIG, agree: true }, { ip: "1.1.1.1", userAgent: "x" });
    const done = (await getBudget(A.manager, id))!;
    const project = (await getProject(A.manager, done.projectId!))!;
    const names = project.stages.map((s) => s.name.toLowerCase());
    // etapas com o mesmo nome aparecem uma vez só
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((n) => n === "medição").length).toBe(1);
  });
});

describe("catálogo padrão de drywall", () => {
  it("completar catálogo só adiciona o que falta e não mexe nos preços da empresa", async () => {
    const { syncDrywallTemplate } = await import("@/server/templates");
    const before = await listServices(B.owner.companyId);
    const parede = before.find((s) => s.name === "Parede de drywall")!;
    await db.update(schema.services).set({ priceCents: 12345 }).where(eq(schema.services.id, parede.id));
    const again = await db.transaction((tx) => syncDrywallTemplate(tx, B.owner.companyId));
    expect(again.added).toEqual({ materials: 0, services: 0, kits: 0 });
    const after = await listServices(B.owner.companyId);
    expect(after.length).toBe(before.length);
    expect(after.find((s) => s.id === parede.id)!.priceCents).toBe(12345);
    expect(after.map((s) => s.unit).sort()).toEqual(["m", "m", "m2", "m2", "m2", "un"]);
  });

  it("material salvo ganha data de preço conferido", async () => {
    const mats = await listMaterials(B.owner.companyId);
    const m = mats[0];
    await db.update(schema.materials).set({ priceUpdatedAt: new Date("2026-01-01") }).where(eq(schema.materials.id, m.id));
    await saveMaterial(B.owner, { ...m, price: undefined });
    const [r] = await db.select().from(schema.materials).where(eq(schema.materials.id, m.id));
    expect(Date.now() - r.priceUpdatedAt.getTime()).toBeLessThan(60_000);
  });
});

describe("empresa só com o sistema (sem site)", () => {
  it("nasce sem site por padrão, sem fotos nos primeiros passos, e o site pode ser ligado depois", async () => {
    const [admin] = await db.select().from(schema.users).where(eq(schema.users.isPlatformAdmin, true));
    const { createCompany, updateBilling } = await import("@/server/platform");
    const { companyPlan } = await import("@/server/plan");
    const { getOnboarding } = await import("@/server/onboarding");
    const { companyId } = await createCompany({ userId: admin.id }, { name: "Só Sistema", slug: "so-sistema", ownerName: "Dono S", ownerEmail: "dono@s.com" });
    expect((await companyPlan(companyId)).siteEnabled).toBe(false);
    expect((await getOnboarding(companyId)).some((s) => s.key === "fotos")).toBe(false);
    await updateBilling({ userId: admin.id }, companyId, { plan: "ESSENCIAL", extraUsers: 0, paidUntil: "", billingNote: "", siteEnabled: true });
    expect((await companyPlan(companyId)).siteEnabled).toBe(true);
    expect((await getOnboarding(companyId)).some((s) => s.key === "fotos")).toBe(true);
  });
});

describe("login único", () => {
  it("lista as empresas ativas da pessoa (para escolher em qual entrar)", async () => {
    const { userCompanies } = await import("@/server/auth");
    expect((await userCompanies(A.manager.userId)).map((c) => c.name)).toEqual(["Empresa A"]);
    await db.insert(schema.memberships).values({ userId: A.manager.userId, companyId: B.owner.companyId, role: "COLLABORATOR" });
    const both = await userCompanies(A.manager.userId);
    expect(both.map((c) => c.name)).toEqual(["Empresa A", "Empresa B"]);
    await db.update(schema.companies).set({ status: "SUSPENDED" }).where(eq(schema.companies.id, B.owner.companyId));
    expect((await userCompanies(A.manager.userId)).length).toBe(1);
    await db.update(schema.companies).set({ status: "ACTIVE" }).where(eq(schema.companies.id, B.owner.companyId));
    await db.delete(schema.memberships).where(and(eq(schema.memberships.companyId, B.owner.companyId), eq(schema.memberships.userId, A.manager.userId)));
  });
});
