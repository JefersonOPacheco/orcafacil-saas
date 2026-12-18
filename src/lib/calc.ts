/**
 * Motor de cálculo dos orçamentos.
 *
 * Funções puras, sem acesso a banco: são usadas no navegador (cálculo ao vivo)
 * e no servidor (cálculo oficial ao salvar). Valores em centavos (inteiros)
 * para não haver erro de arredondamento com dinheiro.
 */

export type KitRule = {
  materialId: string;
  name: string;
  /** Rótulo da embalagem de compra, ex.: "Pacote c/ 500". */
  packageLabel: string;
  /** Quantidade da unidade base em uma embalagem (ex.: 500 parafusos, 2,16 m² de placa). */
  packageSize: number;
  /** Preço de uma embalagem, em centavos. */
  priceCents: number;
  /** Consumo da unidade base por unidade de serviço (ex.: 2 m² de placa por m² de parede). */
  consumptionPerUnit: number;
  /** Perda em %. */
  wastePercent: number;
};

export type LineItem = {
  materialId?: string | null;
  name: string;
  unitLabel: string;
  quantity: number;
  unitPriceCents: number;
};

export type ServiceLine = { unitPriceCents: number; quantity: number };

export type BudgetInput = {
  /** Um serviço só (forma antiga). Ignorado quando `services` vem preenchido. */
  unitPriceCents?: number;
  quantity?: number;
  /** Vários serviços no mesmo orçamento (ex.: parede + forro). */
  services?: ServiceLine[];
  items: LineItem[];
  extraCents: number;
  discountPercent: number;
  /** false = o cliente compra o material: a lista continua calculada, mas fica fora do total. */
  materialsIncluded?: boolean;
  /** Margem (%) sobre o custo dos materiais: os preços dos itens são custo; o cliente vê custo + margem. */
  materialsMarkupPercent?: number;
  /** Frete dos materiais, em centavos (só conta quando a empresa fornece o material). */
  freightCents?: number;
};

export type BudgetTotals = {
  serviceCents: number;
  services: (ServiceLine & { totalCents: number })[];
  materialsCents: number;
  /** Custo dos materiais (sem a margem). */
  materialsCostCents: number;
  freightCents: number;
  extraCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  items: (LineItem & { totalCents: number; costCents: number })[];
};

/** Preço de venda a partir do custo e da margem (%). */
export function withMarkup(costCents: number, markupPercent: number) {
  return Math.round(Math.max(0, costCents) * (1 + Math.max(0, markupPercent || 0) / 100));
}

const EPS = 1e-9;

/** Quantas embalagens comprar para cobrir uma área/quantidade de serviço. */
export function packagesNeeded(serviceQuantity: number, rule: Pick<KitRule, "consumptionPerUnit" | "wastePercent" | "packageSize">): number {
  if (!(serviceQuantity > 0) || !(rule.consumptionPerUnit > 0) || !(rule.packageSize > 0)) return 0;
  const baseNeeded = serviceQuantity * rule.consumptionPerUnit * (1 + Math.max(0, rule.wastePercent) / 100);
  return Math.ceil(baseNeeded / rule.packageSize - EPS);
}

/** Converte as regras de um kit em itens de orçamento para a quantidade informada. */
export function expandKit(serviceQuantity: number, rules: KitRule[]): LineItem[] {
  return rules
    .map((r) => ({
      materialId: r.materialId,
      name: r.name,
      unitLabel: r.packageLabel,
      quantity: packagesNeeded(serviceQuantity, r),
      unitPriceCents: r.priceCents,
    }))
    .filter((i) => i.quantity > 0);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function lineTotal(quantity: number, unitPriceCents: number): number {
  return Math.round(round2(quantity) * unitPriceCents);
}

export function calculateBudget(input: BudgetInput): BudgetTotals {
  const lines = input.services ?? [{ unitPriceCents: input.unitPriceCents ?? 0, quantity: input.quantity ?? 0 }];
  const services = lines.map((l) => {
    const quantity = Math.max(0, round2(l.quantity || 0));
    const unitPriceCents = Math.max(0, Math.round(l.unitPriceCents || 0));
    return { quantity, unitPriceCents, totalCents: Math.round(quantity * unitPriceCents) };
  });
  const serviceCents = services.reduce((s, l) => s + l.totalCents, 0);
  const included = input.materialsIncluded !== false;
  // Com o cliente comprando, não há margem: a lista é só referência.
  const markup = included ? Math.min(500, Math.max(0, input.materialsMarkupPercent || 0)) : 0;
  const items = input.items.map((i) => {
    const q = Math.max(0, round2(i.quantity || 0));
    const cost = Math.max(0, Math.round(i.unitPriceCents || 0));
    const p = withMarkup(cost, markup);
    return { ...i, quantity: q, costCents: cost, unitPriceCents: p, totalCents: lineTotal(q, p) };
  });
  const materialsCents = items.reduce((s, i) => s + i.totalCents, 0);
  const materialsCostCents = items.reduce((s, i) => s + lineTotal(i.quantity, i.costCents), 0);
  const freightCents = included ? Math.max(0, Math.round(input.freightCents || 0)) : 0;
  const extraCents = Math.max(0, Math.round(input.extraCents || 0));
  const subtotalCents = serviceCents + (included ? materialsCents : 0) + freightCents + extraCents;
  const discountPercent = Math.min(100, Math.max(0, round2(input.discountPercent || 0)));
  const discountCents = Math.round((subtotalCents * discountPercent) / 100);
  return {
    serviceCents,
    services,
    materialsCents,
    materialsCostCents,
    freightCents,
    extraCents,
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
    items,
  };
}

/* ---------------------------- formatação ---------------------------- */

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatMoney = (cents: number) => brl.format((cents || 0) / 100);

const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export const formatNumber = (n: number) => num.format(n || 0);

export const UNIT_LABELS: Record<string, { short: string; long: string }> = {
  m2: { short: "m²", long: "metro quadrado" },
  m: { short: "m", long: "metro linear" },
  un: { short: "un", long: "unidade" },
  kg: { short: "kg", long: "quilo" },
  l: { short: "L", long: "litro" },
};
export const unitShort = (u: string) => UNIT_LABELS[u]?.short ?? u;

/** Converte "1.234,56" ou "1234.56" em centavos. */
export function parseMoneyToCents(value: string | number | null | undefined): number {
  if (typeof value === "number") return Math.round(value * 100);
  if (!value) return 0;
  let s = String(value).trim().replace(/[^\d,.-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function parseDecimal(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (!value) return 0;
  let s = String(value).trim();
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export const centsToInput = (cents: number) => ((cents || 0) / 100).toFixed(2).replace(".", ",");

/** Frete: km × valor por km (× 2 se cobra ida e volta). */
export function freightFromKm(km: number, perKmReais: number, roundTrip: boolean, minReais = 0) {
  if (!(km > 0)) return 0;
  const byKm = perKmReais > 0 ? Math.round(km * (roundTrip ? 2 : 1) * perKmReais * 100) : 0;
  return Math.max(byKm, Math.round(Math.max(0, minReais) * 100));
}
