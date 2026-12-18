"use server";

import { revalidatePath } from "next/cache";
import { companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { addPhoto, deletePhoto, regenerateTrackToken } from "@/server/tracking";

export async function uploadPhotoAction(fd: FormData): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const ctx = await companyAction();
    const r = await addPhoto(ctx, { projectId: fd.get("projectId"), stageId: fd.get("stageId") ?? "", caption: fd.get("caption") ?? "" }, fd.get("file") as File | null);
    return r;
  });
}

export async function deletePhotoAction(projectId: string, photoId: string): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction();
    await deletePhoto(ctx, projectId, photoId);
    revalidatePath(`/app/obras/${projectId}`);
  });
}

export async function regenerateTrackAction(projectId: string): Promise<ActionResult> {
  return run(async () => {
    const ctx = await companyAction(["OWNER", "MANAGER"]);
    await regenerateTrackToken(ctx, projectId);
    revalidatePath(`/app/obras/${projectId}`);
  });
}
