"use server";

import { revalidatePath } from "next/cache";
import { companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { deleteProject, setProjectPaused, toggleStage, updateProject } from "@/server/clients-projects";
import { redirect } from "next/navigation";

export async function toggleStageAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    const projectId = String(fd.get("projectId"));
    await toggleStage(ctx, projectId, String(fd.get("stageId")), fd.get("done") === "1");
    revalidatePath(`/app/obras/${projectId}`);
  });
}

export async function updateProjectAction(id: string, payload: unknown): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    await updateProject(ctx, id, payload);
    revalidatePath(`/app/obras/${id}`);
    revalidatePath("/app/obras");
  });
}

export async function pauseProjectAction(_: unknown, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    const id = String(fd.get("projectId"));
    await setProjectPaused(ctx, id, fd.get("pause") === "1", String(fd.get("reason") ?? ""));
    revalidatePath(`/app/obras/${id}`);
    revalidatePath("/app/obras");
  });
}

export async function deleteProjectAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    const ctx = await companyAction(["OWNER"]);
    await deleteProject(ctx, String(fd.get("projectId")));
    revalidatePath("/app", "layout");
  });
  if (r.ok) redirect("/app/obras");
  return r;
}
