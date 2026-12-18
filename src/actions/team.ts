"use server";

import { revalidatePath } from "next/cache";
import { companyAction, type CompanyCtx } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { createMember, deleteDepartment, resetMemberPassword, saveDepartment, updateMember } from "@/server/team";
import { getSettings } from "@/server/settings";
import { appUrl, sendAccessEmail } from "@/server/email";

async function emailAccess(ctx: CompanyCtx, p: { email: string; name: string; password: string; employeeCode?: string | null; reset?: boolean }) {
  const settings = await getSettings(ctx.companyId);
  return sendAccessEmail({
    to: p.email,
    name: p.name,
    companyName: ctx.companyName,
    password: p.password,
    employeeCode: p.employeeCode,
    loginUrl: `${await appUrl()}/login?empresa=${ctx.companySlug}`,
    color: settings.theme.primary,
    reset: p.reset,
    replyTo: settings.content.contact.email || ctx.user.email,
  });
}

const field = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === null || v === "" ? null : String(v);
};

export async function createMemberAction(_: unknown, fd: FormData): Promise<ActionResult<{ password?: string; email: string; employeeCode: string; emailSent: boolean }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const r = await createMember(ctx, {
      name: fd.get("name"),
      email: fd.get("email"),
      role: fd.get("role"),
      managerUserId: field(fd, "managerUserId"),
      departmentId: field(fd, "departmentId"),
      employeeCode: field(fd, "employeeCode") ?? undefined,
      jobTitle: fd.get("jobTitle") ?? "",
      startDate: field(fd, "startDate"),
    });
    const emailSent = await emailAccess(ctx, r);
    revalidatePath("/app/equipe");
    // Se o e-mail saiu, a senha não aparece na tela (só a pessoa recebe).
    return { email: r.email, employeeCode: r.employeeCode, emailSent, ...(emailSent ? {} : { password: r.password }) };
  });
}

export async function updateMemberAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await updateMember(ctx, String(fd.get("userId")), {
      name: fd.get("name"),
      role: fd.get("role"),
      managerUserId: field(fd, "managerUserId"),
      departmentId: field(fd, "departmentId"),
      employeeCode: field(fd, "employeeCode") ?? undefined,
      jobTitle: fd.get("jobTitle") ?? "",
      startDate: field(fd, "startDate"),
      active: fd.get("active") === "on",
    });
    revalidatePath("/app/equipe");
  });
}

export async function resetPasswordAction(_: unknown, fd: FormData): Promise<ActionResult<{ password?: string; email: string; emailSent: boolean }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const r = await resetMemberPassword(ctx, String(fd.get("userId")));
    const emailSent = await emailAccess(ctx, { ...r, reset: true });
    return { email: r.email, emailSent, ...(emailSent ? {} : { password: r.password }) };
  });
}

export async function saveDepartmentAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await saveDepartment(ctx, {
      id: field(fd, "id") ?? undefined,
      name: fd.get("name"),
      active: fd.get("active") === null ? true : fd.get("active") === "on",
      sortOrder: fd.get("sortOrder") || 0,
    });
    revalidatePath("/app/empresa/equipe");
    revalidatePath("/app/equipe");
  });
}

export async function deleteDepartmentAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await deleteDepartment(ctx, String(fd.get("id")));
    revalidatePath("/app/empresa/equipe");
    revalidatePath("/app/equipe");
  });
}
