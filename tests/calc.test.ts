import { describe, expect, it } from "vitest";
import { calculateBudget, freightFromKm, expandKit, packagesNeeded, parseMoneyToCents, parseDecimal } from "@/lib/calc";
import { parseContent, parseTheme, themeCssVars } from "@/lib/site-schema";

describe("consumo de material", () => {
  it("placa de drywall para 40 m² de parede (2 faces, 10% de perda)", () => {
    // 40 m² × 2 faces × 1,10 = 88 m² de placa ÷ 2,16 m² por placa = 40,7 → 41 placas
    expect(packagesNeeded(40, { consumptionPerUnit: 2, wastePercent: 10, packageSize: 2.16 })).toBe(41);
  });
  it("parafusos: 30 por m² de forro em pacotes de 500", () => {
    expect(packagesNeeded(100, { consumptionPerUnit: 30, wastePercent: 5, packageSize: 500 })).toBe(7);
  });
  it("divisão exata não arredonda para cima por erro de ponto flutuante", () => {
    expect(packagesNeeded(3, { consumptionPerUnit: 0.7, wastePercent: 0, packageSize: 2.1 })).toBe(1);
  });
  it("quantidade zero ou regra inválida dá zero", () => {
    expect(packagesNeeded(0, { consumptionPerUnit: 2, wastePercent: 0, packageSize: 1 })).toBe(0);
    expect(packagesNeeded(10, { consumptionPerUnit: 2, wastePercent: 0, packageSize: 0 })).toBe(0);
  });
  it("quantidades escalam com a área (o bug do sistema antigo)", () => {
    const rules = [
      { materialId: "a", name: "Placa", packageLabel: "placa", packageSize: 2.16, priceCents: 4590, consumptionPerUnit: 1.05, wastePercent: 10 },
      { materialId: "b", name: "Parafuso", packageLabel: "pct 500", packageSize: 500, priceCents: 3590, consumptionPerUnit: 20, wastePercent: 0 },
    ];
    const small = expandKit(10, rules);
    const big = expandKit(100, rules);
    expect(small.find((i) => i.name === "Placa")!.quantity).toBe(6);
    expect(big.find((i) => i.name === "Placa")!.quantity).toBe(54);
    expect(big.find((i) => i.name === "Parafuso")!.quantity).toBe(4);
  });
});

describe("totais do orçamento", () => {
  it("soma serviço, materiais e extras e aplica desconto sobre o subtotal", () => {
    const t = calculateBudget({
      unitPriceCents: 7000,
      quantity: 40,
      items: [{ name: "Placa", unitLabel: "placa", quantity: 41, unitPriceCents: 4590 }],
      extraCents: 100000,
      discountPercent: 10,
    });
    expect(t.serviceCents).toBe(280000);
    expect(t.materialsCents).toBe(188190);
    expect(t.subtotalCents).toBe(568190);
    expect(t.discountCents).toBe(56819);
    expect(t.totalCents).toBe(511371);
  });
  it("ignora valores negativos e limita o desconto a 100%", () => {
    const t = calculateBudget({ unitPriceCents: -10, quantity: -5, items: [{ name: "x", unitLabel: "un", quantity: -1, unitPriceCents: 100 }], extraCents: -1, discountPercent: 500 });
    expect(t.totalCents).toBe(0);
  });
  it("metragem com casas decimais", () => {
    const t = calculateBudget({ unitPriceCents: 6500, quantity: 12.35, items: [], extraCents: 0, discountPercent: 0 });
    expect(t.serviceCents).toBe(80275);
  });
});

describe("conversões", () => {
  it("dinheiro em formato brasileiro", () => {
    expect(parseMoneyToCents("1.234,56")).toBe(123456);
    expect(parseMoneyToCents("R$ 65,00")).toBe(6500);
    expect(parseMoneyToCents("65.5")).toBe(6550);
    expect(parseDecimal("2,16")).toBe(2.16);
  });
});

describe("configuração do site", () => {
  it("conteúdo vazio recebe textos padrão completos", () => {
    const c = parseContent({});
    expect(c.hero.title.length).toBeGreaterThan(0);
    expect(c.steps.items).toHaveLength(3);
    expect(c.quote.show).toBe(true);
  });
  it("rejeita cor inválida (evita injeção de CSS)", () => {
    expect(() => parseTheme({ primary: "red;}</style><script>" })).toThrow();
  });
  it("gera variáveis de cor com contraste legível", () => {
    const v = themeCssVars(parseTheme({ primary: "#ffeb3b" }));
    expect(v["--brand-contrast"]).toBe("15 23 42");
    expect(themeCssVars(parseTheme({ primary: "#1d4ed8" }))["--brand-contrast"]).toBe("255 255 255");
  });

  it("material por conta do cliente fica fora do total", () => {
    const t = calculateBudget({ unitPriceCents: 5000, quantity: 10, items: [{ name: "Placa", unitLabel: "un", quantity: 4, unitPriceCents: 4000 }], extraCents: 0, discountPercent: 10, materialsIncluded: false });
    expect(t.materialsCents).toBe(16000);
    expect(t.subtotalCents).toBe(50000);
    expect(t.totalCents).toBe(45000);
  });

  it("margem sobre materiais e frete", () => {
    const t = calculateBudget({ unitPriceCents: 5000, quantity: 10, items: [{ name: "Placa", unitLabel: "un", quantity: 4, unitPriceCents: 4000 }], extraCents: 0, discountPercent: 0, materialsMarkupPercent: 25, freightCents: 3000 });
    expect(t.items[0].unitPriceCents).toBe(5000);
    expect(t.materialsCostCents).toBe(16000);
    expect(t.materialsCents).toBe(20000);
    expect(t.totalCents).toBe(50000 + 20000 + 3000);
    const c = calculateBudget({ unitPriceCents: 5000, quantity: 10, items: [{ name: "Placa", unitLabel: "un", quantity: 4, unitPriceCents: 4000 }], extraCents: 0, discountPercent: 0, materialsMarkupPercent: 25, freightCents: 3000, materialsIncluded: false });
    expect(c.totalCents).toBe(50000);
    expect(freightFromKm(12.5, 2.4, true)).toBe(6000);
    expect(freightFromKm(3, 3, true, 100)).toBe(10000); // 3 km dariam R$ 18: vale o mínimo
    expect(freightFromKm(30, 3, true, 100)).toBe(18000);
    expect(freightFromKm(0, 3, true, 100)).toBe(0);
  });
});

describe("vários serviços", () => {
  it("soma cada serviço com a sua quantidade", () => {
    const t = calculateBudget({ services: [{ unitPriceCents: 9000, quantity: 18 }, { unitPriceCents: 8500, quantity: 12.5 }], items: [], extraCents: 0, discountPercent: 10 });
    expect(t.services.map((s) => s.totalCents)).toEqual([162000, 106250]);
    expect(t.serviceCents).toBe(268250);
    expect(t.totalCents).toBe(268250 - 26825);
  });
});
