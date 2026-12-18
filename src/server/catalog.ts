import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema, type Tx } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { parseDecimal, parseMoneyToCents, type KitRule } from "@/lib/calc";

const UNITS = ["m2", "m", "un", "kg", "l"] as const;

/* ------------------------------ serviços ------------------------------ */

export async function listServices(companyId: string, opts: { onlyActive?: boolean; onlySite?: boolean } = {}) {
  const conds = [eq(schema.services.companyId, companyId)];
  if (opts.onlyActive) conds.push(eq(schema.services.active, true));
  if (opts.onlySite) conds.push(eq(schema.services.showOnSite, true));
  return db.select().from(schema.services).where(and(...conds)).orderBy(asc(schema.services.sortOrder), asc(schema.services.name));
}

export const serviceSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nome muito curto").max(80),
  description: z.string().trim().max(400).default(""),
  unit: z.enum(UNITS).default("m2"),
  priceCents: z.coerce.number().int().min(0, "Preço inválido").max(100_000_000),
  features: z.array(z.string().trim().min(1).max(80)).max(8).default([]),
  showOnSite: z.boolean().default(true),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  imageAssetId: z.string().uuid().nullable().optional(),
  stages: z
    .array(z.object({ name: z.string().trim().min(1).max(80), description: z.string().trim().max(300).default(""), doneOnAccept: z.boolean().default(false) }))
    .max(30)
    .default([]),
});

export async function saveService(ctx: CompanyCtx, raw: unknown) {
  const input = serviceSchema.parse(raw);
  if (input.imageAssetId) await assertAsset(ctx.companyId, input.imageAssetId);
  return db.transaction(async (tx) => {
    const { stages, id, ...data } = input;
    let serviceId = id;
    if (id) {
      const r = await tx
        .update(schema.services)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(schema.services.id, id), eq(schema.services.companyId, ctx.companyId)))
        .returning({ id: schema.services.id });
      if (!r.length) throw new ActionError("Serviço não encontrado.");
    } else {
      const [r] = await tx.insert(schema.services).values({ ...data, companyId: ctx.companyId }).returning({ id: schema.services.id });
      serviceId = r.id;
    }
    await tx.delete(schema.serviceStages).where(and(eq(schema.serviceStages.serviceId, serviceId!), eq(schema.serviceStages.companyId, ctx.companyId)));
    if (stages.length) {
      await tx.insert(schema.serviceStages).values(stages.map((s, i) => ({ ...s, serviceId: serviceId!, companyId: ctx.companyId, sortOrder: i })));
    }
    await audit(ctx, id ? "service.update" : "service.create", "service", serviceId!, { name: data.name, priceCents: data.priceCents }, tx);
    return { id: serviceId! };
  });
}

export async function getServiceStages(companyId: string, serviceId: string) {
  return db
    .select()
    .from(schema.serviceStages)
    .where(and(eq(schema.serviceStages.companyId, companyId), eq(schema.serviceStages.serviceId, serviceId)))
    .orderBy(asc(schema.serviceStages.sortOrder));
}

/* ------------------------------ materiais ----------------------------- */

export async function listMaterials(companyId: string, onlyActive = false) {
  const conds = [eq(schema.materials.companyId, companyId)];
  if (onlyActive) conds.push(eq(schema.materials.active, true));
  const rows = await db.select().from(schema.materials).where(and(...conds)).orderBy(asc(schema.materials.category), asc(schema.materials.name));
  return rows.map((m) => ({ ...m, packageSize: Number(m.packageSize) }));
}

const skuSchema = z
  .string()
  .trim()
  .max(40, "Código muito longo")
  .regex(/^[A-Za-z0-9._\-/]*$/, "Use no código só letras, números, ponto, hífen, barra ou sublinhado");

export const materialSchema = z.object({
  id: z.string().uuid().optional(),
  sku: skuSchema.optional(),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(60).default("Geral"),
  baseUnit: z.enum(UNITS).default("un"),
  packageSize: z.coerce.number().positive("A embalagem precisa ter quantidade maior que zero").max(1_000_000),
  packageLabel: z.string().trim().min(1).max(40),
  priceCents: z.coerce.number().int().min(0).max(100_000_000),
  active: z.boolean().default(true),
});

/** Próximo código automático: MAT-0001, MAT-0002... */
export async function nextSku(companyId: string, tx: Tx | typeof db = db) {
  const [r] = await tx
    .select({
      n: sql<number>`coalesce(max(case when ${schema.materials.sku} ~* '^MAT-[0-9]{1,9}$' then substring(${schema.materials.sku} from 5)::int end), 0) + 1`,
    })
    .from(schema.materials)
    .where(eq(schema.materials.companyId, companyId));
  return `MAT-${String(Number(r.n)).padStart(4, "0")}`;
}

function isUnique(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

export async function saveMaterial(ctx: CompanyCtx, raw: unknown) {
  const { id, sku: rawSku, ...data } = materialSchema.parse(raw);
  try {
    return await saveMaterialInner(ctx, id, rawSku, data);
  } catch (e) {
    if (isUnique(e)) throw new ActionError(`O código ${rawSku} já é usado por outro material.`);
    throw e;
  }
}

async function saveMaterialInner(ctx: CompanyCtx, id: string | undefined, rawSku: string | undefined, data: Omit<z.infer<typeof materialSchema>, "id" | "sku">) {
  const sku = rawSku || (id ? undefined : await nextSku(ctx.companyId));
  const values = { ...data, packageSize: String(data.packageSize), ...(sku ? { sku } : {}) };
  if (id) {
    const r = await db
      .update(schema.materials)
      // Salvar o material = preço conferido agora.
      .set({ ...values, priceUpdatedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(schema.materials.id, id), eq(schema.materials.companyId, ctx.companyId)))
      .returning({ id: schema.materials.id });
    if (!r.length) throw new ActionError("Material não encontrado.");
    await audit(ctx, "material.update", "material", id, { priceCents: data.priceCents });
    return { id };
  }
  const [r] = await db
    .insert(schema.materials)
    .values({ ...values, sku: sku!, companyId: ctx.companyId })
    .returning({ id: schema.materials.id });
  await audit(ctx, "material.create", "material", r.id);
  return r;
}

const CSV_HEADER = ["sku", "nome", "categoria", "unidade_base", "qtd_por_embalagem", "embalagem", "preco", "ativo"];

/** Linhas da planilha de materiais (mesmo formato para exportar e importar). */
export async function materialRows(companyId: string) {
  const rows = await listMaterials(companyId);
  return {
    header: CSV_HEADER,
    rows: rows.map((m) => [m.sku, m.name, m.category, m.baseUnit, m.packageSize, m.packageLabel, m.priceCents / 100, m.active ? "sim" : "nao"]),
  };
}

function csvCell(v: string) {
  const s = String(v ?? "");
  // Evita "CSV injection" ao abrir no Excel.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[;"\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function exportMaterialsCsv(companyId: string) {
  const rows = await listMaterials(companyId);
  const lines = [CSV_HEADER.join(";")];
  for (const m of rows) {
    lines.push(
      [m.sku, m.name, m.category, m.baseUnit, String(m.packageSize).replace(".", ","), m.packageLabel, (m.priceCents / 100).toFixed(2).replace(".", ","), m.active ? "sim" : "nao"]
        .map(csvCell)
        .join(";"),
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = "";
  let q = false;
  const s = text.replace(/^\uFEFF/, "");
  const sep = (s.split("\n")[0].match(/;/g)?.length ?? 0) >= (s.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      cur.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      cur.push(cell);
      rows.push(cur);
      cur = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || cur.length) {
    cur.push(cell);
    rows.push(cur);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/**
 * Importa a planilha: atualiza pelo código (SKU). Linha com SKU que não existe cria material
 * com esse código; linha sem SKU cria material com código automático. O nome pode mudar à vontade.
 */
export async function importMaterialsCsv(ctx: CompanyCtx, text: string) {
  if (text.length > 1_000_000) throw new ActionError("Arquivo muito grande (máx. 1 MB).");
  return importMaterialRows(ctx, parseCsv(text));
}

export async function importMaterialRows(ctx: CompanyCtx, rows: string[][]) {
  if (rows.length < 2) throw new ActionError("Planilha vazia.");
  const header = rows[0].map((h) => String(h ?? "").trim().toLowerCase().replace(/^\uFEFF/, ""));
  const idx = (k: string) => header.indexOf(k);
  if (idx("nome") < 0 || idx("preco") < 0) throw new ActionError(`Cabeçalho esperado: ${CSV_HEADER.join(";")}`);
  if (idx("sku") < 0) throw new ActionError("A planilha precisa da coluna sku. Baixe a planilha atual e edite sobre ela.");
  const existing = await listMaterials(ctx.companyId);
  const bySku = new Map(existing.map((m) => [m.sku.toLowerCase(), m]));
  let created = 0;
  let updated = 0;
  const errors: string[] = [];
  const seen = new Set<string>();
  await db.transaction(async (tx) => {
    for (let r = 1; r < rows.length && r <= 2000; r++) {
      const row = rows[r];
      const get = (k: string) => (idx(k) >= 0 ? String(row[idx(k)] ?? "").trim().replace(/^'/, "") : "");
      if (!row.some((c) => String(c ?? "").trim())) continue;
      const parsed = materialSchema.safeParse({
        sku: get("sku"),
        name: get("nome"),
        category: get("categoria") || "Geral",
        baseUnit: get("unidade_base") || "un",
        packageSize: parseDecimal(get("qtd_por_embalagem") || "1"),
        packageLabel: get("embalagem") || "un",
        priceCents: parseMoneyToCents(get("preco")),
        active: !/^n(ao|ão|o)?$/i.test(get("ativo")),
      });
      if (!parsed.success) {
        errors.push(`Linha ${r + 1}: ${parsed.error.issues[0]?.message}`);
        continue;
      }
      const { id: _i, sku: rawSku, ...d } = parsed.data;
      const key = (rawSku ?? "").toLowerCase();
      if (key && seen.has(key)) {
        errors.push(`Linha ${r + 1}: código ${rawSku} repetido na planilha.`);
        continue;
      }
      if (key) seen.add(key);
      const match = key ? bySku.get(key) : undefined;
      if (match) {
        await tx
          .update(schema.materials)
          // Subir a planilha = preços conferidos agora (mesmo os que não mudaram).
          .set({ ...d, packageSize: String(d.packageSize), priceUpdatedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(schema.materials.id, match.id), eq(schema.materials.companyId, ctx.companyId)));
        updated++;
      } else {
        const sku = rawSku || (await nextSku(ctx.companyId, tx));
        await tx.insert(schema.materials).values({ ...d, sku, packageSize: String(d.packageSize), companyId: ctx.companyId });
        bySku.set(sku.toLowerCase(), { ...d, sku, id: "", packageSize: d.packageSize } as never);
        created++;
      }
    }
  });
  await audit(ctx, "material.import", "material", "", { created, updated, errors: errors.length });
  return { created, updated, errors: errors.slice(0, 20) };
}

/* -------------------------------- kits -------------------------------- */

export async function listKits(companyId: string, onlyActive = false) {
  const conds = [eq(schema.kits.companyId, companyId)];
  if (onlyActive) conds.push(eq(schema.kits.active, true));
  const kits = await db.select().from(schema.kits).where(and(...conds)).orderBy(asc(schema.kits.name));
  if (!kits.length) return [];
  const items = await db
    .select({
      kitId: schema.kitItems.kitId,
      materialId: schema.kitItems.materialId,
      consumptionPerUnit: schema.kitItems.consumptionPerUnit,
      wastePercent: schema.kitItems.wastePercent,
      name: schema.materials.name,
      packageLabel: schema.materials.packageLabel,
      packageSize: schema.materials.packageSize,
      priceCents: schema.materials.priceCents,
      baseUnit: schema.materials.baseUnit,
      materialActive: schema.materials.active,
    })
    .from(schema.kitItems)
    .innerJoin(schema.materials, eq(schema.materials.id, schema.kitItems.materialId))
    .where(
      and(
        eq(schema.kitItems.companyId, companyId),
        inArray(
          schema.kitItems.kitId,
          kits.map((k) => k.id),
        ),
      ),
    )
    .orderBy(asc(schema.materials.category), asc(schema.materials.name));
  return kits.map((k) => ({
    ...k,
    rules: items
      .filter((i) => i.kitId === k.id)
      .map(
        (i): KitRule & { baseUnit: string; materialActive: boolean } => ({
          materialId: i.materialId,
          name: i.name,
          packageLabel: i.packageLabel,
          packageSize: Number(i.packageSize),
          priceCents: i.priceCents,
          consumptionPerUnit: Number(i.consumptionPerUnit),
          wastePercent: Number(i.wastePercent),
          baseUnit: i.baseUnit,
          materialActive: i.materialActive,
        }),
      ),
  }));
}
export type KitWithRules = Awaited<ReturnType<typeof listKits>>[number];

export const kitSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).default(""),
  serviceId: z.string().uuid().nullable().optional(),
  active: z.boolean().default(true),
  items: z
    .array(
      z.object({
        materialId: z.string().uuid(),
        consumptionPerUnit: z.coerce.number().positive("Consumo precisa ser maior que zero").max(100000),
        wastePercent: z.coerce.number().min(0).max(100).default(0),
      }),
    )
    .min(1, "Adicione pelo menos um material")
    .max(60),
});

export async function saveKit(ctx: CompanyCtx, raw: unknown) {
  const input = kitSchema.parse(raw);
  const matIds = [...new Set(input.items.map((i) => i.materialId))];
  const mats = await db
    .select({ id: schema.materials.id })
    .from(schema.materials)
    .where(and(eq(schema.materials.companyId, ctx.companyId), inArray(schema.materials.id, matIds)));
  if (mats.length !== matIds.length) throw new ActionError("Material inválido no kit.");
  if (input.serviceId) {
    const [s] = await db.select({ id: schema.services.id }).from(schema.services).where(and(eq(schema.services.id, input.serviceId), eq(schema.services.companyId, ctx.companyId)));
    if (!s) throw new ActionError("Serviço inválido.");
  }
  return db.transaction(async (tx) => {
    const { items, id, ...data } = input;
    let kitId = id;
    if (id) {
      const r = await tx
        .update(schema.kits)
        .set({ ...data, serviceId: data.serviceId ?? null })
        .where(and(eq(schema.kits.id, id), eq(schema.kits.companyId, ctx.companyId)))
        .returning({ id: schema.kits.id });
      if (!r.length) throw new ActionError("Kit não encontrado.");
      await tx.delete(schema.kitItems).where(and(eq(schema.kitItems.kitId, id), eq(schema.kitItems.companyId, ctx.companyId)));
    } else {
      const [r] = await tx
        .insert(schema.kits)
        .values({ ...data, serviceId: data.serviceId ?? null, companyId: ctx.companyId })
        .returning({ id: schema.kits.id });
      kitId = r.id;
    }
    await tx.insert(schema.kitItems).values(
      items.map((i) => ({
        companyId: ctx.companyId,
        kitId: kitId!,
        materialId: i.materialId,
        consumptionPerUnit: String(i.consumptionPerUnit),
        wastePercent: String(i.wastePercent),
      })),
    );
    await audit(ctx, id ? "kit.update" : "kit.create", "kit", kitId!, {}, tx);
    return { id: kitId! };
  });
}

export async function deleteKit(ctx: CompanyCtx, id: string) {
  await db.delete(schema.kits).where(and(eq(schema.kits.id, id), eq(schema.kits.companyId, ctx.companyId)));
  await audit(ctx, "kit.delete", "kit", id);
}

/* ------------------------------ utilidades ---------------------------- */

export async function assertAsset(companyId: string, assetId: string) {
  const [a] = await db
    .select({ id: schema.assets.id })
    .from(schema.assets)
    .where(and(eq(schema.assets.id, assetId), eq(schema.assets.companyId, companyId)));
  if (!a) throw new ActionError("Imagem inválida.");
}

export async function countUsage(companyId: string) {
  const [r] = await db.execute<{ budgets: number; clients: number; materials: number }>(sql`
    select
      (select count(*) from budgets where company_id = ${companyId})::int as budgets,
      (select count(*) from clients where company_id = ${companyId})::int as clients,
      (select count(*) from materials where company_id = ${companyId})::int as materials
  `).then((r) => r.rows);
  return r;
}
