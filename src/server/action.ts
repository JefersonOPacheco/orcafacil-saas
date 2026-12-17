import "server-only";
import { ZodError } from "zod";
import { unstable_rethrow } from "next/navigation";
import { ActionError } from "./auth";

export type ActionResult<T = unknown> = ({ ok: true } & T) | { ok: false; error: string; fields?: Record<string, string> };

/** Executa uma ação e transforma erros esperados em mensagem amigável (sem vazar detalhes internos). */
export async function run<T extends object>(fn: () => Promise<T | void>): Promise<ActionResult<T>> {
  try {
    const r = await fn();
    return { ok: true, ...(r ?? {}) } as ActionResult<T>;
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ActionError) return { ok: false, error: e.message };
    if (e instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const i of e.issues) fields[i.path.join(".")] ??= i.message;
      return { ok: false, error: e.issues[0]?.message ?? "Dados inválidos.", fields };
    }
    console.error(e);
    return { ok: false, error: "Algo deu errado. Tente novamente." };
  }
}
