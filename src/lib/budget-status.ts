export type BudgetStatus =
  | "REQUEST"
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "SENT"
  | "ACCEPTED"
  | "DECLINED"
  | "REJECTED"
  | "CANCELLED";

export type Role = "OWNER" | "MANAGER" | "COLLABORATOR";

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Administrador",
  MANAGER: "Gestor",
  COLLABORATOR: "Colaborador",
};

export const STATUS_INFO: Record<BudgetStatus, { label: string; tone: Tone; help: string }> = {
  REQUEST: { label: "Pedido do site", tone: "violet", help: "Cliente pediu pelo site. Falta montar a proposta." },
  DRAFT: { label: "Em elaboração", tone: "gray", help: "Ainda sendo montado; o cliente não recebeu." },
  PENDING_APPROVAL: { label: "Aguardando aprovação", tone: "amber", help: "Enviado pelo colaborador para o gestor revisar." },
  APPROVED: { label: "Aprovado internamente", tone: "sky", help: "Pronto para enviar ao cliente." },
  SENT: { label: "Enviado ao cliente", tone: "blue", help: "Aguardando a assinatura do cliente." },
  ACCEPTED: { label: "Aceito pelo cliente", tone: "green", help: "Cliente assinou a proposta." },
  DECLINED: { label: "Recusado pelo cliente", tone: "red", help: "O cliente recusou a proposta." },
  REJECTED: { label: "Devolvido para ajustes", tone: "orange", help: "O gestor pediu ajustes." },
  CANCELLED: { label: "Cancelado", tone: "gray", help: "Cancelado." },
};

export type Tone = "gray" | "violet" | "amber" | "sky" | "blue" | "green" | "red" | "orange";

/** Um orçamento enviado cuja validade passou é exibido como "Vencido" (sem mudar o status no banco). */
export function effectiveStatus(b: { status: BudgetStatus; expiresAt: Date | string | null }, now = new Date()): BudgetStatus | "EXPIRED" {
  if (b.status === "SENT" && b.expiresAt && new Date(b.expiresAt) < now) return "EXPIRED";
  return b.status;
}

export function statusLabel(s: BudgetStatus | "EXPIRED") {
  return s === "EXPIRED" ? "Vencido" : STATUS_INFO[s].label;
}
export function statusTone(s: BudgetStatus | "EXPIRED"): Tone {
  return s === "EXPIRED" ? "gray" : STATUS_INFO[s].tone;
}

/** Status em que a proposta ainda pode ser editada. */
export const EDITABLE: BudgetStatus[] = ["REQUEST", "DRAFT", "REJECTED", "APPROVED", "PENDING_APPROVAL"];

/**
 * Grupos usados em TODOS os painéis, para que os números batam entre si.
 */
export const STATUS_GROUPS = {
  open: ["REQUEST", "DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED"] as BudgetStatus[],
  sent: ["SENT"] as BudgetStatus[],
  won: ["ACCEPTED"] as BudgetStatus[],
  lost: ["DECLINED", "CANCELLED"] as BudgetStatus[],
};

export const PROJECT_STATUS = {
  IN_PROGRESS: { label: "Em andamento", tone: "blue" as const },
  PAUSED: { label: "Pausada", tone: "amber" as const },
  DONE: { label: "Concluída", tone: "green" as const },
  CANCELLED: { label: "Cancelada", tone: "gray" as const },
};
