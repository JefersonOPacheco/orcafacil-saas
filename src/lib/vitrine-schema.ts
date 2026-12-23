import { z } from "zod";

const t = (max: number, def = "") => z.string().trim().max(max).default(def);
const list = <T extends z.ZodTypeAny>(item: T, max: number, def: z.infer<T>[] = []) => z.array(item).max(max).default(def);
const httpsUrl = z
  .string()
  .trim()
  .max(200)
  .transform((s) => (s && !/^https?:\/\//i.test(s) ? `https://${s}` : s))
  .refine((s) => s === "" || /^https:\/\/[^\s<>"']+$/i.test(s), "Use um link começando com https://")
  .default("");

export const vitrineSchema = z.object({
  brand: z
    .object({
      name: t(40, "OrçaFácil"),
      tagline: t(80, "Orçamentos, propostas e obras em um só lugar"),
      /** Cor da marca da plataforma (login, app instalado). */
      color: z
        .string()
        .trim()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .default("#1d4ed8")
        .catch("#1d4ed8"),
    })
    .default({}),
  contact: z
    .object({
      whatsapp: t(30),
      whatsappMessage: t(200, "Olá! Quero conhecer o OrçaFácil para a minha empresa."),
      email: z.union([z.literal(""), z.string().trim().email().max(120)]).default(""),
      instagram: httpsUrl,
    })
    .default({}),
  hero: z
    .object({
      badge: t(60, "Para empresas de reforma, drywall e construção"),
      title: t(120, "Orçamentos que fecham negócio."),
      subtitle: t(300, "Orçamento com cálculo de materiais pela metragem, proposta com assinatura pelo celular e acompanhamento da obra. E, se quiser, um site próprio para a sua empresa."),
      ctaPrimary: t(40, "Quero conhecer"),
      ctaSecondary: t(40, "Ver site de exemplo"),
    })
    .default({}),
  demoSlug: t(40, "demo"),
  pains: list(z.object({ title: t(60), text: t(200) }), 6, [
    { title: "Orçamento no papel ou na planilha", text: "Demora para montar, cada um faz de um jeito e o cálculo de material sempre sai diferente." },
    { title: "Proposta que some no WhatsApp", text: "O cliente recebe um PDF solto, não responde e você nem sabe se ele abriu." },
    { title: "Sem controle da equipe", text: "Desconto sem aprovação, preço desatualizado e ninguém sabe quem está vendendo mais." },
  ]),
  plans: z
    .object({
      show: z.boolean().default(true),
      title: t(80, "Planos"),
      subtitle: t(200, "Comece pequeno e cresça. Sem fidelidade, sem taxa de instalação."),
      note: t(200, "Valores mensais por empresa, sem fidelidade. Pagando o ano à vista, 2 meses grátis."),
      items: list(
        z.object({
          name: t(40),
          price: t(30),
          period: t(20, "/mês"),
          description: t(160),
          features: list(t(80), 10),
          highlight: z.boolean().default(false),
          cta: t(40, "Quero este"),
        }),
        4,
        [
          {
            name: "Essencial",
            price: "97",
            period: "/mês",
            description: "Para quem trabalha sozinho ou com equipe pequena.",
            features: ["Orçamento com cálculo de material", "Orçamentos ilimitados", "Proposta com assinatura online", "Até 3 usuários"],
            highlight: false,
            cta: "Quero este",
          },
          {
            name: "Profissional",
            price: "197",
            period: "/mês",
            description: "Para empresas com equipe de vendas e obras.",
            features: ["Tudo do Essencial", "Gestores com aprovação de orçamentos", "Obras com etapas, fotos e acompanhamento do cliente", "Agenda das obras", "Painel de desempenho", "Até 10 usuários"],
            highlight: true,
            cta: "Quero este",
          },
        ],
      ),
    })
    .default({}),
  /** Serviços vendidos à parte: pacotes de usuários, implantação... */
  extras: z
    .object({
      show: z.boolean().default(true),
      title: t(80, "Precisa de mais?"),
      items: list(z.object({ name: t(60), price: t(30), description: t(200) }), 6, [
        { name: "Site próprio da empresa", price: "49/mês", description: "Opcional em qualquer plano: site com a sua marca, simulador de preço e pedido de orçamento caindo direto no sistema." },
        { name: "+5 usuários", price: "49/mês", description: "Para a equipe crescer sem trocar de plano. Contrate quantos pacotes precisar." },
        { name: "Implantação assistida", price: "397 (único)", description: "Opcional: a gente cadastra seus materiais, preços, kits e equipe e treina o time. Quem preferir configura sozinho, sem pagar nada." },
      ]),
    })
    .default({}),
  /** Depoimentos de clientes (a seção só aparece quando houver pelo menos um). */
  testimonials: z
    .object({
      title: t(100, "Quem usa, recomenda"),
      items: list(z.object({ name: t(60), role: t(80), city: t(60), text: t(400), stars: z.number().int().min(1).max(5).default(5) }), 9),
    })
    .default({}),
  faq: list(z.object({ q: t(160), a: t(600) }), 12, [
    { q: "Preciso instalar alguma coisa?", a: "Não. Funciona no navegador do computador e do celular, e pode ser instalado na tela inicial do celular como um aplicativo." },
    { q: "Meu cliente precisa criar conta para assinar?", a: "Não. Ele recebe um link pelo WhatsApp ou e-mail, vê a proposta com a sua marca e assina com o dedo, na hora." },
    { q: "Consigo usar os meus preços e materiais?", a: "Sim. Você cadastra seus serviços, preços por m² e materiais, ou importa tudo de uma planilha do Excel." },
    { q: "Funciona para outros serviços além de drywall?", a: "Sim. Já vem com catálogos prontos de drywall, pintura, pisos e revestimentos, gesso, elétrica e hidráulica, com serviços, kits e materiais. E dá para cadastrar qualquer outro serviço cobrado por m², metro ou unidade." },
    { q: "Preciso ter um site para usar?", a: "Não. O sistema de orçamentos funciona sozinho: a proposta vai com a sua marca pelo WhatsApp ou e-mail. Se quiser, contratamos também um site próprio da sua empresa, com simulador de preço." },
    { q: "Meus dados ficam seguros?", a: "Sim. Os dados de cada empresa ficam separados, as senhas são criptografadas e tudo que é feito no sistema fica registrado." },
    { q: "Tem fidelidade?", a: "Não. Você pode cancelar quando quiser." },
  ]),
  finalCta: z
    .object({
      title: t(100, "Pronto para mandar orçamentos que impressionam?"),
      subtitle: t(240, "Deixe seu contato. A gente mostra o sistema funcionando com os seus serviços e deixa sua empresa configurada."),
      button: t(40, "Quero conhecer"),
      success: t(200, "Recebemos seu contato! Vamos chamar você no WhatsApp em breve."),
    })
    .default({}),
  seo: z.object({ title: t(80), description: t(200) }).default({}),
});

export type Vitrine = z.infer<typeof vitrineSchema>;

export function parseVitrine(v: unknown): Vitrine {
  const parsed = vitrineSchema.safeParse(v && typeof v === "object" ? v : {});
  return parsed.success ? parsed.data : vitrineSchema.parse({});
}

export function waLink(phone: string, text?: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return "";
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
