import "server-only";
import { materialOriginOf } from "@/lib/site-schema";
import { can } from "@/server/permissions";
import type { CompanyCtx } from "@/server/auth";
import { listKits, listMaterials, listServices } from "@/server/catalog";
import { listMembers } from "@/server/clients-projects";
import { getSettings } from "@/server/settings";
import { ROLE_LABEL } from "@/lib/budget-status";
import { isPriceStale } from "@/lib/materials";

export async function loadEditorData(ctx: CompanyCtx) {
  const [services, materials, kits, members, settings] = await Promise.all([
    listServices(ctx.companyId),
    listMaterials(ctx.companyId),
    listKits(ctx.companyId, true),
    ctx.role === "COLLABORATOR" ? Promise.resolve([]) : listMembers(ctx.companyId),
    getSettings(ctx.companyId),
  ]);
  return {
    services: services.map((s) => ({ id: s.id, name: s.name, unit: s.unit, priceCents: s.priceCents, active: s.active })),
    materials: materials.map((m) => ({ id: m.id, sku: m.sku, name: m.name, category: m.category, packageLabel: m.packageLabel, priceCents: m.priceCents, active: m.active, stale: isPriceStale(m.priceUpdatedAt) })),
    // Kits com material desativado continuam funcionando, mas só com os materiais ativos.
    kits: kits.map((k) => ({ id: k.id, name: k.name, description: k.description, serviceId: k.serviceId, rules: k.rules.filter((r) => r.materialActive) })),
    members: members.map((m) => ({ id: m.id, name: `${m.name} — ${ROLE_LABEL[m.role]}` })),
    maxDiscount: settings.business.maxDiscountCollaborator,
    defaultValidity: settings.business.validityDays,
    planning: {
      markupDefault: settings.business.materialsMarkupPercent,
      freightPerKm: settings.business.freightPerKm,
      freightRoundTrip: settings.business.freightRoundTrip,
      freightMin: settings.business.freightMin,
      companyAddress: materialOriginOf(settings.business),
      canSeeAgenda: ctx.role !== "COLLABORATOR",
      isOwner: ctx.role === "OWNER",
      canPickClient: await can(ctx, "clients"),
    },
  };
}
