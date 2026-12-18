/**
 * Planos da plataforma. Por enquanto a cobrança é manual: o dono da plataforma
 * escolhe o plano de cada empresa em /plataforma e o sistema aplica os limites.
 */
export type PlanKey = "ESSENCIAL" | "PROFISSIONAL" | "EMPRESA";
export type Feature = "managers" | "projects" | "performance";

export const PLANS: Record<PlanKey, { label: string; users: number | null; features: Record<Feature, boolean>; summary: string; hidden?: boolean }> = {
  ESSENCIAL: {
    label: "Essencial",
    users: 3,
    features: { managers: false, projects: false, performance: false },
    summary: "Orçamentos ilimitados com cálculo de material e proposta com assinatura. Até 3 usuários.",
  },
  PROFISSIONAL: {
    label: "Profissional",
    users: 10,
    features: { managers: true, projects: true, performance: true },
    summary: "Tudo do Essencial + gestores com aprovação, obras com etapas e fotos, agenda e desempenho. Até 10 usuários.",
  },
  EMPRESA: {
    label: "Empresa",
    users: null,
    features: { managers: true, projects: true, performance: true },
    summary: "Tudo do Profissional, sem limite de usuários.",
    hidden: true,
  },
};

export const FEATURE_LABEL: Record<Feature, string> = {
  managers: "Perfil de gestor (aprovação de orçamentos)",
  projects: "Obras com etapas, fotos, link de acompanhamento e agenda",
  performance: "Painel de desempenho da equipe",
};

/** Tamanho do pacote de usuários extras vendido à parte. */
export const USER_PACK = 5;

export function planOf(key: string | null | undefined) {
  return PLANS[(key as PlanKey) in PLANS ? (key as PlanKey) : "PROFISSIONAL"];
}

/** Limite de usuários ativos (plano + extras); null = sem limite. */
export function userLimit(plan: string, extraUsers: number) {
  const base = planOf(plan).users;
  return base === null ? null : base + Math.max(0, extraUsers || 0);
}
