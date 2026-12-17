"use server";

import { revalidatePath } from "next/cache";
import { companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { createMember, resetMemberPassword, updateMember } from "@/server/team";

export async function createMemberAction(_: unknown, fd: FormData): Promise<ActionResult<{ password: string; email: string }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    const r = await createMember(ctx, {
      name: fd.get("name"),
      email: fd.get("email"),
      role: fd.get("role"),
      managerUserId: fd.get("managerUserId") || null,
    });
    revalidatePath("/app/equipe");
    return { password: r.password, email: String(fd.get("email")) };
  });
}

export async function updateMemberAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await updateMember(ctx, String(fd.get("userId")), {
      name: fd.get("name"),
      role: fd.get("role"),
      managerUserId: fd.get("managerUserId") || null,
      active: fd.get("active") === "on",
    });
    revalidatePath("/app/equipe");
  });
}

export async function resetPasswordAction(_: unknown, fd: FormData): Promise<ActionResult<{ password: string }>> {
  return run(async () => {
    const ctx = await companyAction(["OWNER"]);
    return resetMemberPassword(ctx, String(fd.get("userId")));
  });
}
