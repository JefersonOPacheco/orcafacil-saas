"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { ActionError, getClientIp, getSession, rateLimit } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { createLead, notifyLead, saveVitrine, updateLead } from "@/server/vitrine";

async function platformActor() {
  const s = await getSession();
  if (!s?.user.isPlatformAdmin) throw new ActionError("Acesso restrito ao dono da plataforma.");
  return { userId: s.user.id };
}

export async function saveVitrineAction(payload: unknown): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    await saveVitrine(actor, payload);
    revalidatePath("/");
  });
}

export async function leadAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    if (String(fd.get("website") ?? "")) return; // robô
    const ip = await getClientIp();
    if (!(await rateLimit(`lead:${ip}`, 5, 3600))) throw new ActionError("Recebemos vários envios seus. Fale com a gente pelo WhatsApp.");
    const { input } = await createLead(
      {
        name: fd.get("name"),
        company: fd.get("company") ?? "",
        phone: fd.get("phone"),
        email: fd.get("email") ?? "",
        city: fd.get("city") ?? "",
        teamSize: fd.get("teamSize") ?? "",
        message: fd.get("message") ?? "",
      },
      ip,
    );
    after(() => notifyLead(input));
  });
}

export async function updateLeadAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    await updateLead(actor, String(fd.get("id")), { status: fd.get("status"), notes: fd.get("notes") ?? "" });
    revalidatePath("/plataforma/interessados");
  });
}

/** Logo da plataforma (login, app instalado e página de vendas). */
export async function platformLogoAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const actor = await platformActor();
    const { savePlatformLogo } = await import("@/server/platform-brand");
    await savePlatformLogo(actor, fd.get("remove") === "1" ? null : (fd.get("file") as File));
    revalidatePath("/", "layout");
  });
}
