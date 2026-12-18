/** Regras dos preços de material e da lista para pedir cotação (funções puras). */

/** Depois de quantos dias o preço de um material é considerado antigo. */
export const STALE_PRICE_DAYS = 30;

export function priceAgeDays(updatedAt: Date | string, now = Date.now()) {
  return Math.floor((now - new Date(updatedAt).getTime()) / 86_400_000);
}

export const isPriceStale = (updatedAt: Date | string, now = Date.now()) => priceAgeDays(updatedAt, now) > STALE_PRICE_DAYS;

/** "dd/mm" (ou "dd/mm/aaaa" se for de outro ano). */
export function shortDate(d: Date | string, now = new Date()) {
  const x = new Date(d);
  const opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" };
  if (x.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return x.toLocaleDateString("pt-BR", opts);
}

const qty = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);

/** Texto para mandar à loja pedindo preço: só material e quantidade, sem os nossos preços. */
export function quoteRequestText(p: {
  companyName: string;
  supplierName?: string;
  budgetNumber?: number;
  items: { name: string; unitLabel: string; quantity: number }[];
  deliveryPlace?: string;
  neededBy?: string | null;
}) {
  const lines = [
    `Olá${p.supplierName ? `, ${p.supplierName}` : ""}! Aqui é da ${p.companyName}.`,
    `Pode me passar o preço (e o prazo de entrega) destes materiais${p.budgetNumber ? ` — orçamento nº ${p.budgetNumber}` : ""}?`,
    "",
    ...p.items.filter((i) => i.quantity > 0).map((i) => `• ${qty(i.quantity)} × ${i.name} (${i.unitLabel})`),
  ];
  const extra = [p.deliveryPlace ? `Entrega em: ${p.deliveryPlace}` : "", p.neededBy ? `Preciso até: ${p.neededBy}` : ""].filter(Boolean);
  if (extra.length) lines.push("", ...extra);
  lines.push("", "Obrigado!");
  return lines.join("\n");
}

/** Link do WhatsApp: com número, abre a conversa da loja; sem, deixa escolher o contato. */
export function whatsappLink(text: string, phone?: string) {
  let n = (phone ?? "").replace(/\D/g, "");
  if (n && n.length <= 11) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
