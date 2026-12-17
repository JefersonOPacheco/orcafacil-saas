"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError, companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { deleteKit, importMaterialsCsv, saveKit, saveMaterial, saveService } from "@/server/catalog";
import { cleanupOrphanAssets, storeImage } from "@/server/settings";
import { parseMoneyToCents, parseDecimal } from "@/lib/calc";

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
    if (!(file instanceof File) || !file.size) throw new ActionError("Escolha um arquivo CSV.");
    const r = await importMaterialsCsv(ctx, await file.text());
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
