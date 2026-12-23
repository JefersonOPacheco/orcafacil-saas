"use server";

import { z } from "zod";
import { companyAction, rateLimit } from "@/server/auth";
import { run, type ActionResult } from "@/server/action";
import { ActionError } from "@/server/auth";
import { distanceKm } from "@/server/geo";
import { agendaCapacity, checkPeriod, loadAgenda } from "@/server/agenda";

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

/** Calendário flutuante do editor: obras e propostas de cada dia do mês (nomes só para quem pode ver a agenda). */
export async function monthAgendaAction(payload: unknown) {
  const ctx = await companyAction();
  const input = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), budgetId: z.string().uuid().optional() }).safeParse(payload);
  if (!input.success) return null;
  const [y, m] = input.data.month.split("-").map(Number);
  const from = `${input.data.month}-01`;
  const to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const [cap, { byDay }] = await Promise.all([
    agendaCapacity(ctx.companyId),
    loadAgenda(ctx.companyId, from, to, { excludeBudgetId: input.data.budgetId, includeProposals: true }),
  ]);
  const names = ctx.role !== "COLLABORATOR";
  const days: Record<string, { obras: string[]; propostas: string[] }> = {};
  for (const [d, list] of byDay) {
    const obras = list.filter((i) => i.kind === "obra" && i.status !== "PAUSED");
    const props = list.filter((i) => i.kind === "proposta");
    if (!obras.length && !props.length) continue;
    const label = (i: (typeof list)[number]) => (names ? `${i.clientName || i.name}${i.city ? ` · ${i.city}` : ""}` : "Obra");
    days[d] = { obras: obras.map(label), propostas: props.map((i) => (names ? i.clientName || i.name : "Proposta")) };
  }
  return { capacity: cap, days };
}
