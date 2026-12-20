import { z } from "zod";

const hex = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida")
  .transform((s) => s.toLowerCase());
const text = (max: number, def = "") => z.string().trim().max(max).default(def);
const list = <T extends z.ZodTypeAny>(item: T, max: number, def: z.infer<T>[] = []) => z.array(item).max(max).default(def);

/** Só aceita links https (bloqueia "javascript:" e afins). */
const httpsUrl = z
  .string()
  .trim()
  .max(200)
  .transform((s) => (s && !/^https?:\/\//i.test(s) ? `https://${s}` : s))
  .refine((s) => s === "" || /^https:\/\/[^\s<>"']+$/i.test(s), "Use um link começando com https://")
  .default("");

export const FONT_OPTIONS = {
  moderna: { label: "Moderna", stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' },
  classica: { label: "Clássica", stack: 'Georgia, Cambria, "Times New Roman", Times, serif' },
  arredondada: { label: "Arredondada", stack: '"Nunito", "Varela Round", ui-rounded, "SF Pro Rounded", system-ui, sans-serif' },
  tecnica: { label: "Técnica", stack: '"Trebuchet MS", "Lucida Grande", Verdana, system-ui, sans-serif' },
  condensada: { label: "Condensada", stack: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif' },
} as const;
export type FontKey = keyof typeof FONT_OPTIONS;
const fontKey = z.enum(Object.keys(FONT_OPTIONS) as [FontKey, ...FontKey[]]);

export const themeSchema = z.object({
  primary: hex.default("#1d4ed8"),
  accent: hex.default("#f59e0b"),
  dark: hex.default("#0f172a"),
  font: fontKey.default("moderna"),
  headingFont: fontKey.default("moderna"),
  radius: z.enum(["reto", "suave", "arredondado"]).default("suave"),
  heroOverlay: z.coerce.number().int().min(0).max(90).default(55),
});

export const contentSchema = z.object({
  seo: z
    .object({
      title: text(80),
      description: text(200),
    })
    .default({}),
  hero: z
    .object({
      badge: text(60, "Atendimento rápido e preço justo"),
      title: text(120, "Seu projeto feito com qualidade"),
      subtitle: text(300, "Peça seu orçamento online e receba a proposta em até 24 horas."),
      ctaPrimary: text(40, "Pedir orçamento grátis"),
      ctaSecondary: text(40, "Ver serviços"),
      highlights: list(text(60), 4, ["Orçamento em 24h", "Preço transparente", "Garantia do serviço"]),
    })
    .default({}),
  services: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Nossos serviços"),
      subtitle: text(200, "Preço claro por metro quadrado, sem surpresas."),
      showPrices: z.boolean().default(true),
      pricePrefix: text(30, "a partir de"),
      priceNote: text(160, "Valor do serviço. Materiais conforme o projeto."),
    })
    .default({}),
  /** Simulador no topo: o visitante escolhe o serviço, digita a metragem e vê uma estimativa na hora. */
  calculator: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Simule o valor do seu serviço"),
      note: text(200, "Estimativa da mão de obra. O valor final sai na proposta, depois de conferirmos as medidas."),
    })
    .default({}),
  /** Números da empresa (só use números reais). */
  stats: z
    .object({
      show: z.boolean().default(false),
      items: list(z.object({ value: text(20), label: text(60) }), 4, [
        { value: "", label: "obras entregues" },
        { value: "", label: "anos de experiência" },
        { value: "", label: "de garantia" },
      ]),
    })
    .default({}),
  benefits: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Por que escolher a gente"),
      subtitle: text(200, "Cuidamos de cada detalhe para a sua obra não virar dor de cabeça."),
      items: list(z.object({ title: text(60), text: text(200) }), 6, [
        { title: "Preço claro desde o início", text: "Proposta detalhada, com serviço, materiais e prazo. Sem surpresa no meio da obra." },
        { title: "Prazo combinado e cumprido", text: "Você sabe o dia de início, os dias e o horário em que a equipe vai estar no local." },
        { title: "Obra limpa e organizada", text: "Protegemos o ambiente e deixamos tudo limpo ao final de cada etapa." },
        { title: "Garantia por escrito", text: "Serviço feito por equipe especializada, com garantia registrada na proposta." },
      ]),
    })
    .default({}),
  /** Mostra que o cliente aprova a proposta e acompanha a obra pelo celular. */
  digital: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Você acompanha tudo pelo celular"),
      subtitle: text(200, "Sem papelada e sem ficar perguntando como está a obra."),
    })
    .default({}),
  portfolio: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Trabalhos realizados"),
      subtitle: text(200, "Alguns projetos que entregamos."),
    })
    .default({}),
  about: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Quem somos"),
      text: text(1500, "Somos uma equipe especializada, com anos de experiência e compromisso com prazo e acabamento."),
      bullets: list(text(80), 6, ["Equipe própria", "Obra limpa e organizada", "Garantia por escrito"]),
    })
    .default({}),
  steps: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Como funciona"),
      items: list(z.object({ title: text(60), text: text(200) }), 6, [
        { title: "Peça o orçamento", text: "Conte o que precisa pelo formulário ou WhatsApp." },
        { title: "Receba a proposta", text: "Enviamos a proposta detalhada para você aprovar online." },
        { title: "Executamos a obra", text: "Você acompanha cada etapa até a entrega." },
      ]),
    })
    .default({}),
  testimonials: z
    .object({
      show: z.boolean().default(false),
      title: text(80, "O que dizem nossos clientes"),
      items: list(z.object({ name: text(60), place: text(60), text: text(400) }), 9),
    })
    .default({}),
  faq: z
    .object({
      show: z.boolean().default(false),
      title: text(80, "Perguntas frequentes"),
      items: list(z.object({ q: text(160), a: text(600) }), 12),
    })
    .default({}),
  quote: z
    .object({
      show: z.boolean().default(true),
      title: text(80, "Peça seu orçamento"),
      subtitle: text(200, "Preencha o formulário e entraremos em contato."),
      buttonText: text(40, "Enviar pedido"),
      successMessage: text(300, "Recebemos seu pedido! Em breve entraremos em contato."),
    })
    .default({}),
  contact: z
    .object({
      phone: text(30),
      whatsapp: text(30),
      email: z.union([z.literal(""), z.string().trim().email().max(120)]).default(""),
      address: text(200),
      city: text(80),
      hours: text(120),
      instagram: httpsUrl,
      facebook: httpsUrl,
      showWhatsappButton: z.boolean().default(true),
    })
    .default({}),
  footer: z
    .object({
      text: text(300),
      /** Link discreto "Área da equipe" no rodapé, para funcionários entrarem no painel. */
      showStaffLink: z.boolean().default(true),
      staffLinkText: text(40, "Área da equipe"),
    })
    .default({}),
});

export const businessSchema = z.object({
  legalName: text(120),
  document: text(30),
  validityDays: z.coerce.number().int().min(1).max(365).default(15),
  /** Desconto máximo que um colaborador pode dar sem passar pelo gestor. */
  maxDiscountCollaborator: z.coerce.number().min(0).max(100).default(10),
  /** Por quantos dias o link de acompanhamento continua aberto depois que a obra é concluída. */
  trackLinkDays: z.coerce.number().int().min(1).max(365).default(30),
  /** Endereço da empresa — ponto de saída do material para calcular o frete. */
  address: z
    .object({
      zip: text(12),
      street: text(160),
      number: text(20),
      complement: text(80),
      district: text(80),
      city: text(80),
      state: text(2),
    })
    .default({})
    .catch({ zip: "", street: "", number: "", complement: "", district: "", city: "", state: "" }),
  /** De onde sai o material (depósito, loja parceira...). Por padrão, o endereço da empresa. */
  materialOrigin: z
    .object({
      sameAsCompany: z.boolean().default(true),
      zip: text(12),
      street: text(160),
      number: text(20),
      complement: text(80),
      district: text(80),
      city: text(80),
      state: text(2),
    })
    .default({})
    .catch({ sameAsCompany: true, zip: "", street: "", number: "", complement: "", district: "", city: "", state: "" }),
  /** Frete: valor por km rodado, em reais. 0 = não calcula. */
  freightPerKm: z.coerce.number().min(0).max(1000).default(0).catch(0),
  /** Cobra a volta do caminhão também (km × 2). */
  freightRoundTrip: z.boolean().default(true).catch(true),
  /** Frete mínimo em reais (obra perto não paga a viagem só pelos km). */
  freightMin: z.coerce.number().min(0).max(100000).default(0).catch(0),
  /** O administrador escondeu o quadro "Primeiros passos" do painel. */
  onboardingHidden: z.boolean().default(false).catch(false),
  /** Loja onde a empresa compra o material (botão "pedir cotação" no orçamento). */
  supplierName: text(80, ""),
  /** WhatsApp da loja (só números). Vazio = escolhe o contato na hora. */
  supplierWhatsapp: text(20, ""),
  /** Margem padrão (%) sobre o custo dos materiais. */
  materialsMarkupPercent: z.coerce.number().min(0).max(500).default(0).catch(0),
  /** O que o colaborador pode fazer (gestor e administrador podem tudo). Padrão: o mais restrito. */
  collaborator: z
    .object({
      /** Montar orçamentos (os dele, com aprovação do gestor) e ver valores. */
      budgets: z.boolean().default(false),
      /** Ver e cadastrar clientes. */
      clients: z.boolean().default(false),
      /** Concluir etapas e enviar fotos das obras em que é responsável. */
      projectUpdates: z.boolean().default(false),
    })
    .default({})
    .catch({ budgets: false, clients: false, projectUpdates: false }),
  /** Quantas obras a equipe toca ao mesmo tempo — a agenda avisa quando passa disso. */
  maxConcurrentProjects: z.coerce.number().int().min(1).max(50).default(2).catch(2),
  paymentTerms: text(1000, "50% na aprovação e 50% na entrega."),
  proposalTerms: text(2000, "Valores válidos pelo prazo indicado. Serviços não descritos nesta proposta serão orçados à parte."),
});

export type Theme = z.infer<typeof themeSchema>;
export type SiteContent = z.infer<typeof contentSchema>;
export type Business = z.infer<typeof businessSchema>;

export const parseTheme = (v: unknown): Theme => themeSchema.parse(safeObj(v));
export const parseContent = (v: unknown): SiteContent => contentSchema.parse(safeObj(v));
export const parseBusiness = (v: unknown): Business => businessSchema.parse(safeObj(v));

function safeObj(v: unknown) {
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

/* ------------------------------ cores ------------------------------- */

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as [number, number, number];
}
function luminance([r, g, b]: [number, number, number]) {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const rgbVar = (c: [number, number, number]) => c.join(" ");
const contrastOn = (c: [number, number, number]): [number, number, number] =>
  luminance(c) > 0.45 ? [15, 23, 42] : [255, 255, 255];

export function themeCssVars(theme: Theme): Record<string, string> {
  const p = hexToRgb(theme.primary);
  const a = hexToRgb(theme.accent);
  const d = hexToRgb(theme.dark);
  const radius = { reto: "0.25rem", suave: "0.75rem", arredondado: "1.5rem" }[theme.radius];
  return {
    "--brand": rgbVar(p),
    "--brand-dark": rgbVar(mix(p, [0, 0, 0], 0.35)),
    "--brand-light": rgbVar(mix(p, [255, 255, 255], 0.88)),
    "--brand-contrast": rgbVar(contrastOn(p)),
    "--accent": rgbVar(a),
    "--accent-contrast": rgbVar(contrastOn(a)),
    "--site-dark": rgbVar(d),
    "--site-radius": radius,
    "--site-font": FONT_OPTIONS[theme.font].stack,
    "--site-heading-font": FONT_OPTIONS[theme.headingFont].stack,
  };
}

/** Endereço de saída do material que vale para o frete. */
export function materialOriginOf(b: Business) {
  const o = b.materialOrigin;
  return o.sameAsCompany ? { ...b.address, label: "Endereço da empresa" } : { zip: o.zip, street: o.street, number: o.number, complement: o.complement, district: o.district, city: o.city, state: o.state, label: "Saída do material" };
}
