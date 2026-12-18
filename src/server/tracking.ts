import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, count, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db, schema } from "@/db";
import { ActionError, type CompanyCtx } from "./auth";
import { audit } from "./audit";
import { appUrl } from "./email";
import { getProject } from "./clients-projects";
import { parseBusiness, parseContent, parseTheme } from "@/lib/site-schema";
import { assertCan } from "./permissions";
import { planOf } from "@/lib/plans";

/**
 * Acompanhamento da obra pelo cliente: link só de leitura (/acompanhar/<token>)
 * com as etapas e as fotos. Expira X dias depois de a obra ser concluída
 * (configurável pela empresa). As fotos continuam guardadas para a equipe.
 */

const pr = schema.projects;
const ph = schema.projectPhotos;

export const MAX_PHOTOS_PER_PROJECT = 80;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

export const newTrackToken = () => randomBytes(18).toString("base64url");

export async function trackUrl(token: string) {
  return `${await appUrl()}/acompanhar/${token}`;
}

type TrackState = { open: boolean; reason?: "cancelled" | "expired"; closesAt: Date | null };

export function trackState(p: { status: string; finishedAt: Date | null }, days: number, now = new Date()): TrackState {
  if (p.status === "CANCELLED") return { open: false, reason: "cancelled", closesAt: null };
  if (p.status === "DONE") {
    const closesAt = new Date((p.finishedAt ?? now).getTime() + days * 86400_000);
    return closesAt > now ? { open: true, closesAt } : { open: false, reason: "expired", closesAt };
  }
  return { open: true, closesAt: null };
}

async function businessOf(companyId: string) {
  const [s] = await db.select({ business: schema.companySettings.business }).from(schema.companySettings).where(eq(schema.companySettings.companyId, companyId));
  return parseBusiness(s?.business);
}

/** Garante que a obra tem um token (obras antigas ou criadas manualmente). */
export async function ensureTrackToken(companyId: string, projectId: string, current: string | null) {
  if (current) return current;
  const token = newTrackToken();
  const [r] = await db
    .update(pr)
    .set({ trackToken: sql`coalesce(${pr.trackToken}, ${token})` })
    .where(and(eq(pr.id, projectId), eq(pr.companyId, companyId)))
    .returning({ t: pr.trackToken });
  return r?.t ?? token;
}

/** Painel: dados do link e das fotos de uma obra que a pessoa pode ver. */
export async function getProjectTracking(ctx: CompanyCtx, project: { id: string; status: string; finishedAt: Date | null; trackToken: string | null }) {
  const [token, business, photos] = await Promise.all([
    ensureTrackToken(ctx.companyId, project.id, project.trackToken),
    businessOf(ctx.companyId),
    listPhotos(project.id),
  ]);
  return { token, url: await trackUrl(token), state: trackState(project, business.trackLinkDays), days: business.trackLinkDays, photos };
}

export async function listPhotos(projectId: string) {
  return db
    .select({ id: ph.id, stageId: ph.stageId, caption: ph.caption, width: ph.width, height: ph.height, bytes: ph.bytes, createdAt: ph.createdAt })
    .from(ph)
    .where(eq(ph.projectId, projectId))
    .orderBy(asc(ph.createdAt));
}

/** Gestor/dono ou o responsável pela obra. */
async function assertCanEdit(ctx: CompanyCtx, projectId: string) {
  const proj = await getProject(ctx, projectId);
  if (!proj) throw new ActionError("Obra não encontrada.");
  if (ctx.role === "COLLABORATOR" && proj.responsibleId !== ctx.userId) throw new ActionError("Só o responsável ou um gestor podem mexer nas fotos desta obra.");
  await assertCan(ctx, "projectUpdates");
  return proj;
}

const photoInput = z.object({
  projectId: z.string().uuid(),
  stageId: z.union([z.literal(""), z.string().uuid()]).default(""),
  caption: z.string().trim().max(200).default(""),
});

export async function addPhoto(ctx: CompanyCtx, raw: unknown, file: File | null) {
  const input = photoInput.parse(raw);
  const proj = await assertCanEdit(ctx, input.projectId);
  if (proj.status === "CANCELLED") throw new ActionError("A obra está cancelada.");
  if (!file || typeof file === "string" || file.size === 0) throw new ActionError("Escolha uma foto.");
  if (file.size > 15 * 1024 * 1024) throw new ActionError("Foto muito grande (máx. 15 MB).");
  if (input.stageId && !proj.stages.some((s) => s.id === input.stageId)) throw new ActionError("Etapa inválida.");
  const [{ n }] = await db.select({ n: count() }).from(ph).where(eq(ph.projectId, proj.id));
  if (n >= MAX_PHOTOS_PER_PROJECT) throw new ActionError(`Limite de ${MAX_PHOTOS_PER_PROJECT} fotos por obra. Apague alguma antes de enviar outra.`);

  let data: Buffer, thumb: Buffer, width: number | undefined, height: number | undefined;
  try {
    const src = Buffer.from(await file.arrayBuffer());
    // rotate() aplica a orientação da câmera; metadados (como GPS) são descartados.
    const out = await sharp(src, { limitInputPixels: 80_000_000 }).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer({ resolveWithObject: true });
    data = out.data;
    width = out.info.width;
    height = out.info.height;
    thumb = await sharp(data).resize(480, 480, { fit: "cover" }).webp({ quality: 60 }).toBuffer();
  } catch {
    throw new ActionError("Não foi possível ler a imagem. Envie uma foto JPG, PNG ou WebP.");
  }
  const [row] = await db
    .insert(ph)
    .values({
      companyId: ctx.companyId,
      projectId: proj.id,
      stageId: input.stageId || null,
      caption: input.caption,
      data,
      thumb,
      width,
      height,
      bytes: data.length + thumb.length,
      createdById: ctx.userId,
    })
    .returning({ id: ph.id });
  await audit(ctx, "project.photo.add", "project", proj.id, { photo: row.id });
  return { id: row.id };
}

export async function deletePhoto(ctx: CompanyCtx, projectId: string, photoId: string) {
  if (!z.string().uuid().safeParse(photoId).success) throw new ActionError("Foto não encontrada.");
  await assertCanEdit(ctx, projectId);
  const r = await db
    .delete(ph)
    .where(and(eq(ph.id, photoId), eq(ph.projectId, projectId), eq(ph.companyId, ctx.companyId)))
    .returning({ id: ph.id });
  if (!r.length) throw new ActionError("Foto não encontrada.");
  await audit(ctx, "project.photo.delete", "project", projectId, { photo: photoId });
}

/** Troca o link: o anterior para de funcionar na hora. */
export async function regenerateTrackToken(ctx: CompanyCtx, projectId: string) {
  if (ctx.role === "COLLABORATOR") throw new ActionError("Somente gestores trocam o link.");
  const proj = await getProject(ctx, projectId);
  if (!proj) throw new ActionError("Obra não encontrada.");
  await db.update(pr).set({ trackToken: newTrackToken() }).where(and(eq(pr.id, proj.id), eq(pr.companyId, ctx.companyId)));
  await audit(ctx, "project.track.regenerate", "project", proj.id);
}

/** Foto para o painel (sessão já validada pela rota). */
export async function photoForCompany(ctx: CompanyCtx, photoId: string, thumb: boolean) {
  if (!z.string().uuid().safeParse(photoId).success) return null;
  const [row] = await db
    .select({ projectId: ph.projectId, data: thumb ? ph.thumb : ph.data, mime: ph.mime })
    .from(ph)
    .where(and(eq(ph.id, photoId), eq(ph.companyId, ctx.companyId)));
  if (!row) return null;
  // Mesma regra de visibilidade das obras.
  if (!(await getProject(ctx, row.projectId))) return null;
  return row;
}

async function projectByToken(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const [row] = await db
    .select({ project: pr, company: schema.companies })
    .from(pr)
    .innerJoin(schema.companies, eq(schema.companies.id, pr.companyId))
    .where(and(eq(pr.trackToken, token), eq(schema.companies.status, "ACTIVE")));
  return row ?? null;
}

/** Foto pelo link público: só enquanto o link está aberto. */
export async function photoForToken(token: string, photoId: string, thumb: boolean) {
  if (!z.string().uuid().safeParse(photoId).success) return null;
  const row = await projectByToken(token);
  if (!row) return null;
  if (!planOf(row.company.plan).features.projects) return null;
  const business = await businessOf(row.company.id);
  if (!trackState(row.project, business.trackLinkDays).open) return null;
  const [photo] = await db
    .select({ data: thumb ? ph.thumb : ph.data, mime: ph.mime })
    .from(ph)
    .where(and(eq(ph.id, photoId), eq(ph.projectId, row.project.id)));
  return photo ?? null;
}

/** Tudo o que a página pública de acompanhamento mostra. */
export async function getPublicTracking(token: string) {
  const row = await projectByToken(token);
  if (!row) return null;
  const { project, company } = row;
  // Acompanhamento faz parte do plano Profissional.
  if (!planOf(company.plan).features.projects) return null;
  const [settings] = await db.select().from(schema.companySettings).where(eq(schema.companySettings.companyId, company.id));
  const business = parseBusiness(settings?.business);
  const state = trackState(project, business.trackLinkDays);
  const base = {
    company: { name: company.name, slug: company.slug, logoAssetId: settings?.logoAssetId ?? null },
    theme: parseTheme(settings?.theme),
    contact: parseContent(settings?.content).contact,
    state,
    projectName: project.name,
    finishedAt: project.finishedAt,
  };
  if (!state.open) return { ...base, open: false as const };
  const [client] = await db.select({ name: schema.clients.name }).from(schema.clients).where(eq(schema.clients.id, project.clientId));
  const [budget] = project.budgetId
    ? await db.select({ address: schema.budgets.address, number: schema.budgets.number }).from(schema.budgets).where(eq(schema.budgets.id, project.budgetId))
    : [];
  const stages = await db
    .select({ id: schema.projectStages.id, name: schema.projectStages.name, description: schema.projectStages.description, done: schema.projectStages.done, doneAt: schema.projectStages.doneAt })
    .from(schema.projectStages)
    .where(eq(schema.projectStages.projectId, project.id))
    .orderBy(asc(schema.projectStages.sortOrder));
  const photos = await listPhotos(project.id);
  return {
    ...base,
    open: true as const,
    status: project.status,
    clientFirstName: (client?.name ?? "").split(" ")[0],
    address: budget?.address ?? {},
    startDate: project.startDate,
    endDate: project.endDate,
    workDays: project.workDays,
    workStart: project.workStart,
    workEnd: project.workEnd,
    stages,
    photos: photos.map((p) => ({ id: p.id, stageId: p.stageId, caption: p.caption, width: p.width, height: p.height, createdAt: p.createdAt })),
  };
}
