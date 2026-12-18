"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { ActionError, companyAction, getSession } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { closeAsCompany, createTicket, notifyNewTicket, notifyReply, replyAsCompany, replyAsPlatform } from "@/server/support";

const fileOf = (fd: FormData) => {
  const f = fd.get("image");
  return f && typeof f !== "string" && f.size > 0 ? f : null;
};

export async function createTicketAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const ctx = await companyAction();
    const { id } = await createTicket(ctx, { category: fd.get("category"), subject: fd.get("subject"), body: fd.get("body"), context: fd.get("context") ?? "" }, fileOf(fd));
    after(() => notifyNewTicket(id));
    return { id };
  });
  if (r.ok) redirect(`/app/suporte/${(r as { id: string }).id}`);
  return r;
}

export async function replyTicketAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    const id = String(fd.get("ticketId"));
    await replyAsCompany(ctx, id, { body: fd.get("body"), context: fd.get("context") ?? "" }, fileOf(fd));
    revalidatePath(`/app/suporte/${id}`);
  });
}

export async function closeTicketAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    const id = String(fd.get("ticketId"));
    await closeAsCompany(ctx, id);
    revalidatePath(`/app/suporte/${id}`);
  });
}

export async function platformReplyAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const s = await getSession();
    if (!s?.user.isPlatformAdmin) throw new ActionError("Acesso restrito ao dono da plataforma.");
    const id = String(fd.get("ticketId"));
    const r = await replyAsPlatform({ userId: s.user.id, name: s.user.name }, id, { body: fd.get("body") ?? "", status: fd.get("status") });
    if (r.notify) after(() => notifyReply(id));
    revalidatePath(`/plataforma/chamados/${id}`);
    revalidatePath("/plataforma", "layout");
  });
}
