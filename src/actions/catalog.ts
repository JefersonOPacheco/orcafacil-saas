"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError, companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { deleteKit, importMaterialRows, importMaterialsCsv, saveKit, saveMaterial, saveService } from "@/server/catalog";
import { readXlsx } from "@/server/spreadsheet";
import { cleanupOrphanAssets, storeImage } from "@/server/settings";
import { parseMoneyToCents, parseDecimal } from "@/lib/calc";
import { syncTemplate, templateByKey } from "@/server/templates";
import { audit } from "@/server/audit";

const OWNER = ["OWNER"] as const;

export async function saveServiceAction(payload: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    const r = await saveService(ctx, payload);
    revalidatePath("/app/catalogo");
    revalidatePath(`/${ctx.companySlug}`);
    return r;
  });
}

export async function serviceImageAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    const id = String(fd.get("id"));
    const remove = fd.get("remove") === "1";
    const file = fd.get("file");
    const assetId = remove ? null : await storeImage(ctx, file as File, "service");
    await db.update(schema.services).set({ imageAssetId: assetId }).where(and(eq(schema.services.id, id), eq(schema.services.companyId, ctx.companyId)));
    await cleanupOrphanAssets(ctx.companyId);
    revalidatePath("/app/catalogo");
    revalidatePath(`/${ctx.companySlug}`);
  });
}

export async function saveMaterialAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    await saveMaterial(ctx, {
      id: fd.get("id") || undefined,
      sku: String(fd.get("sku") ?? "").trim() || undefined,
      name: fd.get("name"),
      category: fd.get("category") || "Geral",
      baseUnit: fd.get("baseUnit"),
      packageSize: parseDecimal(String(fd.get("packageSize") ?? "1")),
      packageLabel: fd.get("packageLabel"),
      priceCents: parseMoneyToCents(String(fd.get("price") ?? "")),
      active: fd.get("active") === "on",
    });
    revalidatePath("/app/catalogo/materiais");
  });
}

export async function importMaterialsAction(_: unknown, fd: FormData): Promise<ActionResult<{ created: number; updated: number; errors: string[] }>> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) throw new ActionError("Escolha a planilha (Excel ou CSV).");
    if (file.size > 3 * 1024 * 1024) throw new ActionError("Arquivo muito grande (máx. 3 MB).");
    const isXlsx = /\.xlsx$/i.test(file.name) || file.type.includes("spreadsheetml");
    let r;
    if (isXlsx) {
      let rows: string[][];
      try {
        rows = await readXlsx(Buffer.from(await file.arrayBuffer()));
      } catch {
        throw new ActionError("Não consegui ler o arquivo Excel. Salve como .xlsx e tente de novo.");
      }
      r = await importMaterialRows(ctx, rows);
    } else {
      r = await importMaterialsCsv(ctx, await file.text());
    }
    revalidatePath("/app/catalogo/materiais");
    return r;
  });
}

export async function saveKitAction(payload: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    const r = await saveKit(ctx, payload);
    revalidatePath("/app/catalogo/kits");
    return r;
  });
}

export async function deleteKitAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    await deleteKit(ctx, String(fd.get("id")));
    revalidatePath("/app/catalogo/kits");
  });
}

/** Adiciona os serviços, kits e materiais de um catálogo pronto (drywall, pintura, pisos…) que a empresa ainda não tem. */
export async function completeCatalogAction(_: unknown, fd: FormData): Promise<ActionResult<{ services: number; kits: number; materials: number }>> {
  return run(async () => {
    const ctx = await companyAction([...OWNER]);
    const tpl = templateByKey(String(fd.get("area") || "drywall"));
    if (!tpl) throw new ActionError("Catálogo não encontrado.");
    const { added } = await db.transaction((tx) => syncTemplate(tx, ctx.companyId, tpl));
    await audit(ctx, "catalog.complete", "company", ctx.companyId, { area: tpl.key, ...added });
    revalidatePath("/app/catalogo");
    revalidatePath("/app/catalogo/kits");
    revalidatePath("/app/catalogo/materiais");
    revalidatePath(`/${ctx.companySlug}`);
    return added;
  });
}
