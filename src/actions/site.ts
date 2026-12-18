"use server";

import { revalidatePath } from "next/cache";
import { companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { addPortfolio, deletePortfolio, saveBusiness, saveContent, saveTheme, setSlotImage, updatePortfolio, type Slot } from "@/server/settings";

async function refresh(slug: string) {
  revalidatePath(`/${slug}`);
  revalidatePath("/app", "layout");
}

export async function saveThemeAction(payload: unknown): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await saveTheme(ctx, payload);
    await refresh(ctx.companySlug);
  });
}

export async function saveContentAction(payload: unknown): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await saveContent(ctx, payload);
    await refresh(ctx.companySlug);
  });
}

export async function saveBusinessAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await saveBusiness(
      ctx,
      {
        legalName: fd.get("legalName") ?? "",
        document: fd.get("document") ?? "",
        validityDays: fd.get("validityDays"),
        maxDiscountCollaborator: String(fd.get("maxDiscountCollaborator") ?? "").replace(",", "."),
        trackLinkDays: fd.get("trackLinkDays") ?? undefined,
        address: Object.fromEntries(["zip", "street", "number", "complement", "district", "city", "state"].map((k) => [k, String(fd.get(`addr_${k}`) ?? "")])),
        materialOrigin: {
          sameAsCompany: fd.get("origin_same") === "on",
          ...Object.fromEntries(["zip", "street", "number", "complement", "district", "city", "state"].map((k) => [k, String(fd.get(`origin_${k}`) ?? "")])),
        },
        freightPerKm: String(fd.get("freightPerKm") ?? "0").replace(",", ".") || "0",
        freightRoundTrip: fd.get("freightRoundTrip") === "on",
        freightMin: String(fd.get("freightMin") ?? "0").replace(/\./g, "").replace(",", ".") || "0",
        materialsMarkupPercent: String(fd.get("materialsMarkupPercent") ?? "0").replace(",", ".") || "0",
        maxConcurrentProjects: fd.get("maxConcurrentProjects") ?? undefined,
        collaborator: {
          budgets: fd.get("collab_budgets") === "on",
          clients: fd.get("collab_clients") === "on",
          projectUpdates: fd.get("collab_projectUpdates") === "on",
        },
        paymentTerms: fd.get("paymentTerms") ?? "",
        proposalTerms: fd.get("proposalTerms") ?? "",
      },
      String(fd.get("companyName") ?? ""),
    );
    await refresh(ctx.companySlug);
  });
}

export async function slotImageAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const slot = String(fd.get("slot")) as Slot;
    if (!["logo", "favicon", "hero", "about"].includes(slot)) throw new Error("slot inválido");
    const remove = fd.get("remove") === "1";
    await setSlotImage(ctx, slot, remove ? null : (fd.get("file") as File));
    await refresh(ctx.companySlug);
  });
}

export async function addPortfolioAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await addPortfolio(ctx, fd.get("file") as File, {
      title: fd.get("title"),
      description: fd.get("description") ?? "",
      category: fd.get("category") ?? "",
      sortOrder: fd.get("sortOrder") || 0,
      active: true,
    });
    await refresh(ctx.companySlug);
  });
}

export async function updatePortfolioAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await updatePortfolio(ctx, String(fd.get("id")), {
      title: fd.get("title"),
      description: fd.get("description") ?? "",
      category: fd.get("category") ?? "",
      sortOrder: fd.get("sortOrder") || 0,
      active: fd.get("active") === "on",
    });
    await refresh(ctx.companySlug);
  });
}

export async function deletePortfolioAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await deletePortfolio(ctx, String(fd.get("id")));
    await refresh(ctx.companySlug);
  });
}
