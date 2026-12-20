"use server";

import { getSettings } from "@/server/settings";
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

const ADDR = ["zip", "street", "number", "complement", "district", "city", "state"] as const;
const num = (v: FormDataEntryValue | null) => String(v ?? "0").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".") || "0";

/**
 * Configurações da empresa, por aba: cada formulário manda só os campos dele
 * (o "_secao" diz quais), e o resto das configurações é mantido.
 */
export async function saveBusinessAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const current = (await getSettings(ctx.companyId)).business;
    const section = String(fd.get("_secao") ?? "");
    let patch: Record<string, unknown> = {};
    let companyName: string | undefined;
    if (section === "dados") {
      companyName = String(fd.get("companyName") ?? "");
      patch = {
        legalName: fd.get("legalName") ?? "",
        document: fd.get("document") ?? "",
        address: Object.fromEntries(ADDR.map((k) => [k, String(fd.get(`addr_${k}`) ?? "")])),
      };
    } else if (section === "propostas") {
      patch = {
        validityDays: fd.get("validityDays"),
        maxDiscountCollaborator: num(fd.get("maxDiscountCollaborator")),
        paymentTerms: fd.get("paymentTerms") ?? "",
        proposalTerms: fd.get("proposalTerms") ?? "",
      };
    } else if (section === "materiais") {
      patch = {
        materialsMarkupPercent: num(fd.get("materialsMarkupPercent")),
        freightPerKm: num(fd.get("freightPerKm")),
        freightRoundTrip: fd.get("freightRoundTrip") === "on",
        freightMin: num(fd.get("freightMin")),
        supplierName: String(fd.get("supplierName") ?? "").trim(),
        supplierWhatsapp: String(fd.get("supplierWhatsapp") ?? "").replace(/\D/g, ""),
        materialOrigin: { sameAsCompany: fd.get("origin_same") === "on", ...Object.fromEntries(ADDR.map((k) => [k, String(fd.get(`origin_${k}`) ?? "")])) },
      };
    } else if (section === "obras") {
      patch = { maxConcurrentProjects: fd.get("maxConcurrentProjects"), trackLinkDays: fd.get("trackLinkDays") };
    } else if (section === "permissoes") {
      patch = {
        collaborator: {
          budgets: fd.get("collab_budgets") === "on",
          clients: fd.get("collab_clients") === "on",
          projectUpdates: fd.get("collab_projectUpdates") === "on",
        },
      };
    } else {
      throw new Error("seção inválida");
    }
    await saveBusiness(ctx, { ...current, ...patch }, companyName);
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

export async function hideOnboardingAction(_: unknown, _fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const { hideOnboarding } = await import("@/server/settings");
    await hideOnboarding(ctx);
    revalidatePath("/app");
  });
}
