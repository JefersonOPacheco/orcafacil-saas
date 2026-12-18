"use server";

import { z } from "zod";
import { companyAction, rateLimit } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { ActionError } from "@/server/auth";
import { distanceKm } from "@/server/geo";
import { checkPeriod } from "@/server/agenda";

const addr = z.object({
  zip: z.string().max(12).optional(),
  number: z.string().max(20).optional(),
  street: z.string().max(160).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(2).optional(),
});

/** Distância (só ida) entre o endereço de saída do material e a obra. */
export async function distanceAction(payload: unknown): Promise<ActionResult<{ km: number; note: string; from: string; to: string }>> {
  return run(async () => {
    const ctx = await companyAction();
    if (!(await rateLimit(`geo:${ctx.companyId}`, 30, 600))) throw new ActionError("Muitas consultas seguidas. Espere alguns minutos ou digite os km.");
    const { from, to } = z.object({ from: addr, to: addr }).parse(payload);
    const r = await distanceKm(from, to);
    if (!r.ok) throw new ActionError(r.error);
    return { km: r.km, note: r.note, from: r.from, to: r.to };
  });
}

export async function checkPeriodAction(payload: unknown) {
  const ctx = await companyAction();
  const input = z
    .object({ startDate: z.string(), endDate: z.string(), workDays: z.array(z.number().int().min(0).max(6)).max(7), budgetId: z.string().uuid().optional() })
    .safeParse(payload);
  if (!input.success) return null;
  return checkPeriod(ctx, input.data);
}
