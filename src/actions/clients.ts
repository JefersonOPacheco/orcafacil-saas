"use server";

import { revalidatePath } from "next/cache";
import { companyAction } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { listClients, saveClient } from "@/server/clients-projects";
import { can } from "@/server/permissions";

export async function searchClientsAction(q: string) {
  const ctx = await companyAction();
  if (!(await can(ctx, "clients"))) return [];
  const rows = await listClients(ctx, String(q ?? "").slice(0, 80), 10);
  return rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, address: r.address }));
}

export async function saveClientAction(_: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const ctx = await companyAction();
    const r = await saveClient(ctx, {
      id: fd.get("id") || undefined,
      name: fd.get("name"),
      email: fd.get("email") ?? "",
      phone: fd.get("phone") ?? "",
      document: fd.get("document") ?? "",
      notes: fd.get("notes") ?? "",
      address: {
        zip: fd.get("zip") ?? "",
        street: fd.get("street") ?? "",
        number: fd.get("number") ?? "",
        complement: fd.get("complement") ?? "",
        district: fd.get("district") ?? "",
        city: fd.get("city") ?? "",
        state: String(fd.get("state") ?? "").toUpperCase(),
      },
    });
    revalidatePath("/app/clientes");
    return r;
  });
}
