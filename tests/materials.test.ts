import { describe, expect, it } from "vitest";
import { isPriceStale, quoteRequestText, whatsappLink } from "@/lib/materials";

describe("preço antigo e pedido de cotação", () => {
  it("avisa depois de 30 dias", () => {
    const now = new Date("2026-12-18T12:00:00Z").getTime();
    expect(isPriceStale(new Date("2026-11-20T12:00:00Z"), now)).toBe(false);
    expect(isPriceStale(new Date("2026-11-10T12:00:00Z"), now)).toBe(true);
  });
  it("monta a lista sem preços e o link do WhatsApp da loja", () => {
    const t = quoteRequestText({ companyName: "Drywall Prime", supplierName: "Obramax", budgetNumber: 7, items: [{ name: "Placa ST", unitLabel: "Placa", quantity: 21 }, { name: "Zero", unitLabel: "un", quantity: 0 }], deliveryPlace: "Pinheiros, São Paulo", neededBy: "12/01/2027" });
    expect(t).toContain("Olá, Obramax!");
    expect(t).toContain("• 21 × Placa ST (Placa)");
    expect(t).not.toContain("Zero");
    expect(t).not.toContain("R$");
    expect(t).toContain("Entrega em: Pinheiros, São Paulo");
    expect(whatsappLink("oi", "(11) 98765-4321")).toBe("https://wa.me/5511987654321?text=oi");
    expect(whatsappLink("oi")).toBe("https://wa.me/?text=oi");
  });
});

import { formatPersonName } from "@/lib/br";
describe("nomes de pessoas", () => {
  it("primeira letra maiúscula, menos da/de/do/dos/e", () => {
    expect(formatPersonName("  joão   DA silva ")).toBe("João da Silva");
    expect(formatPersonName("MARIA DOS SANTOS E SOUZA")).toBe("Maria dos Santos e Souza");
    expect(formatPersonName("ana-maria d'ávila")).toBe("Ana-Maria d'Ávila");
    expect(formatPersonName("ítalo é")).toBe("Ítalo É");
    expect(formatPersonName("de souza")).toBe("De Souza");
  });
});
