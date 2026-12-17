import "server-only";
import { db, schema } from "@/db";
import type { Tx } from "@/db";
import { getClientIp } from "./auth";

export async function audit(
  ctx: { companyId?: string | null; userId?: string | null },
  action: string,
  entity = "",
  entityId = "",
  meta: Record<string, unknown> = {},
  tx?: Tx,
) {
  let ip: string | null = null;
  try {
    ip = await getClientIp();
  } catch {
    ip = null;
  }
  await (tx ?? db).insert(schema.auditLogs).values({
    companyId: ctx.companyId ?? null,
    userId: ctx.userId ?? null,
    action,
    entity,
    entityId,
    meta,
    ip,
  });
}
