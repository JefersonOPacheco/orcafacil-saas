import "server-only";
import { eq } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { ELETRICA, GESSO, HIDRAULICA, PINTURA, PISOS } from "./templates-areas";

/**
 * Catálogo padrão de drywall (empresa nova ou "completar catálogo").
 *
 * Revisado em 12/2026 com referências de São Paulo:
 * - consumos por m² / metro: Base Lar Pontual (out/2026) e manuais dos fabricantes;
 * - preços de material: varejo de SP (Lar Pontual/Economat, Telhanorte, Mercado Livre) — cada empresa ajusta pelos da sua loja;
 * - preço do serviço = só mão de obra (o material entra pelos kits, com a margem da empresa).
 *   Referências de mão de obra em SP: parede R$ 47–79/m², forro R$ 33–54/m², sanca ~R$ 64/m (autônomo, sem BDI);
 *   os valores abaixo já incluem a margem de uma empresa (impostos, deslocamento, garantia).
 */
export type Mat = { key: string; name: string; category: string; baseUnit: string; packageSize: number; packageLabel: string; price: number; aliases?: string[] };

const MATERIALS: Mat[] = [
  { key: "placa_st", name: "Placa de drywall ST 12,5mm 1,20 x 1,80 m", category: "Placas", baseUnit: "m2", packageSize: 2.16, packageLabel: "Placa (2,16 m²)", price: 42.9 },
  { key: "placa_ru", name: "Placa de drywall RU (verde, resistente à umidade) 1,20 x 1,80 m", category: "Placas", baseUnit: "m2", packageSize: 2.16, packageLabel: "Placa (2,16 m²)", price: 62.5, aliases: ["Placa de drywall RU (resistente à umidade) 1,20 x 1,80 m"] },
  { key: "guia48", name: "Perfil guia 48 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 21.9 },
  { key: "montante48", name: "Perfil montante 48 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 26.9 },
  { key: "guia70", name: "Perfil guia 70 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 29.9 },
  { key: "montante70", name: "Perfil montante 70 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 36.9 },
  { key: "f530", name: "Perfil F530 para forro", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 19.9 },
  { key: "cantoneira", name: "Cantoneira de borda para forro (perimetral)", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 14.9, aliases: ["Tabica / cantoneira de borda"] },
  { key: "tabica", name: "Tabica para forro (acabamento com sombra)", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 39.9 },
  { key: "omega", name: "Perfil canaleta ômega", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 14.9 },
  { key: "cant_perf", name: "Cantoneira perfurada (proteção de quinas)", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 9.9 },
  { key: "pendural", name: "Regulador / pendural para F530", category: "Acessórios", baseUnit: "un", packageSize: 1, packageLabel: "Unidade", price: 1.2 },
  { key: "tirante", name: "Arame galvanizado nº 10 (tirante)", category: "Acessórios", baseUnit: "un", packageSize: 1, packageLabel: "Unidade", price: 1.9 },
  { key: "ta25", name: "Parafuso placa-metal TA 25 mm", category: "Fixação", baseUnit: "un", packageSize: 1000, packageLabel: "Caixa c/ 1000", price: 39.9 },
  { key: "lb13", name: "Parafuso metal-metal LB 13 mm", category: "Fixação", baseUnit: "un", packageSize: 1000, packageLabel: "Caixa c/ 1000", price: 34.9 },
  { key: "bucha", name: "Bucha 6 mm com parafuso", category: "Fixação", baseUnit: "un", packageSize: 100, packageLabel: "Pacote c/ 100", price: 18.9 },
  { key: "fita", name: "Fita de papel microperfurada 50 mm", category: "Acabamento", baseUnit: "m", packageSize: 150, packageLabel: "Rolo 150 m", price: 32.9 },
  { key: "massa", name: "Massa para juntas de drywall", category: "Acabamento", baseUnit: "kg", packageSize: 15, packageLabel: "Balde 15 kg", price: 59.9 },
  { key: "la50", name: "Lã de vidro 50 mm", category: "Isolamento", baseUnit: "m2", packageSize: 15, packageLabel: "Rolo 15 m² (1,20 × 12,5 m)", price: 239.9 },
];

export type Svc = {
  key: string;
  name: string;
  description: string;
  unit: "m2" | "m" | "un";
  price: number;
  features: string[];
  aliases?: string[];
  /** [nome, descrição, já concluída quando o cliente aceita?] */
  stages: [string, string, boolean?][];
};

const MEDICAO: [string, string, boolean] = ["Medição", "Visita técnica e conferência das medidas", true];
const PROTECAO: [string, string] = ["Proteção do local", "Proteção de móveis e pisos"];
const JUNTAS: [string, string] = ["Tratamento de juntas", "Fita e massa nas emendas e nos parafusos"];
const FINAL: [string, string] = ["Acabamento e limpeza", "Lixamento, conferência e limpeza da obra"];

const SERVICES: Svc[] = [
  {
    key: "divisoria",
    name: "Parede de drywall",
    description: "Divisória para criar quarto, closet ou escritório, sem quebra-quebra.",
    unit: "m2",
    price: 85,
    features: ["Divisória de ambientes", "Com isolamento acústico", "Banheiro e cozinha (placa verde)"],
    aliases: ["Parede / divisória de drywall"],
    stages: [
      MEDICAO,
      ["Marcação", "Marcação no piso e no teto"],
      ["Estrutura", "Guias e montantes a cada 60 cm"],
      ["Instalações", "Passagem de elétrica e hidráulica (se houver)"],
      ["Isolamento", "Lã de vidro entre os montantes (se contratado)"],
      ["Fechamento", "Placas nas duas faces"],
      JUNTAS,
      FINAL,
    ],
  },
  {
    key: "forro",
    name: "Forro de drywall (teto rebaixado)",
    description: "Rebaixa o teto para esconder tubulação e embutir spots e LED.",
    unit: "m2",
    price: 65,
    features: ["Forro liso", "Forro com tabica (efeito flutuante)", "Pontos para spots e LED"],
    aliases: ["Forro de drywall"],
    stages: [
      MEDICAO,
      PROTECAO,
      ["Estrutura", "Cantoneira ou tabica no perímetro, tirantes e perfis F530"],
      ["Fechamento", "Fixação das placas e recortes para luminárias"],
      JUNTAS,
      FINAL,
    ],
  },
  {
    key: "sanca",
    name: "Sanca de drywall",
    description: "Sanca aberta ou fechada para iluminação indireta. Preço por metro.",
    unit: "m",
    price: 90,
    features: ["Sanca aberta para LED", "Sanca fechada", "Sanca invertida"],
    stages: [MEDICAO, PROTECAO, ["Estrutura", "Perfis e cantoneiras da sanca"], ["Fechamento", "Placas, recortes e quinas protegidas"], JUNTAS, FINAL],
  },
  {
    key: "cortineiro",
    name: "Cortineiro de drywall",
    description: "Rebaixo junto à janela que esconde o trilho da cortina. Preço por metro.",
    unit: "m",
    price: 70,
    features: ["Esconde o trilho", "Pronto para cortina ou persiana", "Pode receber LED"],
    stages: [MEDICAO, PROTECAO, ["Estrutura", "Perfis do cortineiro"], ["Fechamento", "Placas e quinas protegidas"], JUNTAS, FINAL],
  },
  {
    key: "revestimento",
    name: "Revestimento de parede em drywall",
    description: "Placa sobre a parede de alvenaria para deixá-la reta ou criar painel de TV.",
    unit: "m2",
    price: 60,
    features: ["Corrige parede torta", "Painel de TV", "Esconde fiação"],
    aliases: ["Revestimento de parede"],
    stages: [
      ["Medição", "Conferência das medidas e do prumo", true],
      ["Estrutura", "Fixação dos perfis ômega na parede"],
      ["Fechamento", "Fixação das placas"],
      JUNTAS,
      FINAL,
    ],
  },
  {
    key: "nicho",
    name: "Nicho de drywall",
    description: "Nicho embutido para banheiro, sala ou quarto (até 60 × 40 cm). Preço por unidade.",
    unit: "un",
    price: 180,
    features: ["Banheiro (placa verde)", "Sala e quarto", "Pode receber LED"],
    stages: [MEDICAO, ["Estrutura", "Requadro com perfis"], ["Fechamento", "Placas e quinas protegidas"], JUNTAS, FINAL],
  },
];

/** [chave do material, consumo por unidade do serviço (m², metro ou unidade), perda %] */
export type Rule = [string, number, number];
export type KitDef = { name: string; description: string; service: string; rules: Rule[]; aliases?: string[] };
/** Um catálogo pronto de uma área (drywall, pintura, pisos…). */
export type TemplateDef = { key: string; label: string; materials: Mat[]; services: Svc[]; kits: KitDef[] };
const PAREDE_COMUM: Rule[] = [
  ["ta25", 30, 10],
  ["lb13", 4, 10],
  ["bucha", 1.5, 10],
  ["fita", 3, 10],
  ["massa", 0.7, 10],
];
const FORRO_COMUM: Rule[] = [
  ["placa_st", 1, 5],
  ["f530", 1.7, 10],
  ["pendural", 1.5, 5],
  ["tirante", 1.5, 5], // um tirante por pendural
  ["bucha", 1.5, 10],
  ["ta25", 15, 10],
  ["fita", 1.5, 10],
  ["massa", 0.4, 10],
];

const KITS: KitDef[] = [
  {
    name: "Parede de drywall — simples 48 mm",
    aliases: ["Parede simples 48 mm"],
    description: "Estrutura 48 mm, placa comum nas duas faces, montantes a cada 60 cm.",
    service: "divisoria",
    rules: [["placa_st", 2, 5], ["guia48", 0.8, 5], ["montante48", 1.8, 10], ...PAREDE_COMUM],
  },
  {
    name: "Parede de drywall — acústica com lã de vidro",
    aliases: ["Parede acústica 70 mm com lã de vidro"],
    description: "Estrutura 70 mm, placa comum nas duas faces e lã de vidro 50 mm.",
    service: "divisoria",
    rules: [["placa_st", 2, 5], ["guia70", 0.8, 5], ["montante70", 1.8, 10], ["la50", 1, 5], ...PAREDE_COMUM],
  },
  {
    name: "Parede de drywall — banheiro e cozinha (placa verde)",
    description: "Estrutura 70 mm e placa resistente à umidade nas duas faces.",
    service: "divisoria",
    aliases: ["Parede para área úmida", "Parede para banheiro e cozinha (placa verde)"],
    rules: [["placa_ru", 2, 5], ["guia70", 0.8, 5], ["montante70", 1.8, 10], ...PAREDE_COMUM],
  },
  {
    name: "Forro de drywall (teto rebaixado) — liso",
    description: "Perfis F530 a cada 60 cm, cantoneira no perímetro e placa comum.",
    service: "forro",
    aliases: ["Forro estruturado F530", "Forro liso com cantoneira"],
    rules: [...FORRO_COMUM, ["cantoneira", 0.6, 10]],
  },
  {
    name: "Forro de drywall (teto rebaixado) — com tabica (efeito flutuante)",
    aliases: ["Forro com tabica (efeito flutuante)"],
    description: "Igual ao forro liso, com tabica no perímetro (fresta de sombra junto à parede).",
    service: "forro",
    rules: [...FORRO_COMUM, ["tabica", 0.6, 10]],
  },
  {
    name: "Sanca de drywall",
    aliases: ["Sanca (por metro)"],
    description: "Sanca de até 60 cm de largura, com cantoneira de proteção na quina.",
    service: "sanca",
    rules: [
      ["placa_st", 0.63, 10],
      ["f530", 2, 10],
      ["cantoneira", 1, 10],
      ["pendural", 1, 5],
      ["tirante", 1, 5],
      ["bucha", 1, 10],
      ["ta25", 10, 10],
      ["cant_perf", 1, 10],
      ["fita", 2, 10],
      ["massa", 0.4, 10],
    ],
  },
  {
    name: "Cortineiro de drywall",
    aliases: ["Cortineiro (por metro)"],
    description: "Cortineiro de 15 a 20 cm junto à janela.",
    service: "cortineiro",
    rules: [
      ["placa_st", 0.5, 10],
      ["f530", 1.5, 10],
      ["cantoneira", 1, 10],
      ["bucha", 1, 10],
      ["ta25", 8, 10],
      ["cant_perf", 1, 10],
      ["fita", 1.5, 10],
      ["massa", 0.3, 10],
    ],
  },
  {
    name: "Revestimento de parede em drywall",
    aliases: ["Revestimento com perfil ômega"],
    description: "Placa comum sobre perfis ômega fixados na alvenaria.",
    service: "revestimento",
    rules: [
      ["placa_st", 1, 5],
      ["omega", 1.7, 10],
      ["bucha", 2, 10],
      ["ta25", 16, 10],
      ["fita", 1.5, 10],
      ["massa", 0.5, 10],
    ],
  },
  {
    name: "Nicho de drywall",
    aliases: ["Nicho (por unidade, até 60 × 40 cm)"],
    description: "Requadro em perfil 48 mm, placa e cantoneira nas quinas.",
    service: "nicho",
    rules: [
      ["placa_st", 0.6, 10],
      ["montante48", 3, 10],
      ["guia48", 1.5, 10],
      ["ta25", 25, 10],
      ["lb13", 8, 10],
      ["cant_perf", 2, 10],
      ["fita", 2, 10],
      ["massa", 0.5, 10],
    ],
  },
];

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Coloca o catálogo padrão de drywall na empresa, só com o que falta (comparando pelo nome).
 * Nunca muda preço nem nome do que a empresa já tem. Usado na criação da empresa e no botão
 * "Completar catálogo".
 */
export async function syncDrywallTemplate(tx: Tx | typeof db, companyId: string) {
  return syncTemplate(tx, companyId, DRYWALL);
}

/** Coloca um catálogo pronto na empresa, só com o que falta (nunca muda o que ela já tem). */
export async function syncTemplate(tx: Tx | typeof db, companyId: string, tpl: TemplateDef) {
  const { materials: MATERIALS, services: SERVICES, kits: KITS } = tpl;
  const added = { materials: 0, services: 0, kits: 0 };
  const findByName = <T extends { name: string }>(rows: T[], names: string[]) => rows.find((r) => names.some((n) => norm(r.name) === norm(n)));

  const mats = await tx.select({ id: schema.materials.id, name: schema.materials.name, sku: schema.materials.sku }).from(schema.materials).where(eq(schema.materials.companyId, companyId));
  let nextNum = mats.reduce((m, r) => Math.max(m, /^MAT-\d+$/i.test(r.sku) ? Number(r.sku.slice(4)) : 0), 0);
  const matIds: Record<string, string> = {};
  for (const m of MATERIALS) {
    const found = findByName(mats, [m.name, ...(m.aliases ?? [])]);
    if (found) {
      matIds[m.key] = found.id;
      continue;
    }
    nextNum++;
    const [r] = await tx
      .insert(schema.materials)
      .values({
        companyId,
        sku: `MAT-${String(nextNum).padStart(4, "0")}`,
        name: m.name,
        category: m.category,
        baseUnit: m.baseUnit,
        packageSize: String(m.packageSize),
        packageLabel: m.packageLabel,
        priceCents: Math.round(m.price * 100),
      })
      .returning({ id: schema.materials.id });
    matIds[m.key] = r.id;
    added.materials++;
  }

  const svcs = await tx.select({ id: schema.services.id, name: schema.services.name, sortOrder: schema.services.sortOrder }).from(schema.services).where(eq(schema.services.companyId, companyId));
  let order = svcs.reduce((m, r) => Math.max(m, r.sortOrder), -1);
  const svcIds: Record<string, string> = {};
  for (const s of SERVICES) {
    const found = findByName(svcs, [s.name, ...(s.aliases ?? [])]);
    if (found) {
      svcIds[s.key] = found.id;
      continue;
    }
    const [r] = await tx
      .insert(schema.services)
      .values({ companyId, name: s.name, description: s.description, unit: s.unit, priceCents: Math.round(s.price * 100), features: s.features, sortOrder: ++order })
      .returning({ id: schema.services.id });
    svcIds[s.key] = r.id;
    added.services++;
    await tx
      .insert(schema.serviceStages)
      .values(s.stages.map(([name, description, doneOnAccept], j) => ({ companyId, serviceId: r.id, name, description, sortOrder: j, doneOnAccept: !!doneOnAccept })));
  }

  const kits = await tx.select({ name: schema.kits.name }).from(schema.kits).where(eq(schema.kits.companyId, companyId));
  for (const k of KITS) {
    if (findByName(kits, [k.name, ...(k.aliases ?? [])])) continue;
    const [r] = await tx
      .insert(schema.kits)
      .values({ companyId, name: k.name, description: k.description, serviceId: svcIds[k.service] })
      .returning({ id: schema.kits.id });
    await tx.insert(schema.kitItems).values(
      k.rules.map(([key, c, w]) => ({ companyId, kitId: r.id, materialId: matIds[key], consumptionPerUnit: String(c), wastePercent: String(w) })),
    );
    added.kits++;
  }
  return { services: svcIds, materials: matIds, added };
}

export const DRYWALL: TemplateDef = { key: "drywall", label: "Drywall", materials: MATERIALS, services: SERVICES, kits: KITS };

/** Empresa nova: catálogo completo. */
export const applyDrywallTemplate = syncDrywallTemplate;

/** Para mostrar na tela o que o botão "Completar catálogo" adiciona. */
export const DRYWALL_TEMPLATE_SUMMARY = {
  services: SERVICES.map((s) => s.name),
  kits: KITS.map((k) => k.name),
  /** Nome novo de cada kit padrão, a partir dos nomes antigos (usado na correção de dados). */
  kitRenames: KITS.flatMap((k) => (k.aliases ?? []).map((old) => [old, k.name, k.description] as const)),
  aliasesOf: (name: string) => SERVICES.find((s) => s.name === name)?.aliases ?? [],
};

export const DEFAULT_DEPARTMENTS = ["Administrativo", "Comercial", "Financeiro", "RH", "Obras"];

export async function createDefaultDepartments(tx: Tx | typeof db, companyId: string) {
  await tx.insert(schema.departments).values(DEFAULT_DEPARTMENTS.map((name, i) => ({ companyId, name, sortOrder: i })));
}

/** Todos os catálogos prontos, na ordem em que aparecem. */
export const TEMPLATES: TemplateDef[] = [DRYWALL, PINTURA, PISOS, GESSO, ELETRICA, HIDRAULICA];
export const templateByKey = (k: string) => TEMPLATES.find((t) => t.key === k);
/** Serviços do catálogo que a empresa ainda não tem (comparando pelo nome e nomes antigos). */
export function missingServices(tpl: TemplateDef, haveNames: string[]) {
  const have = new Set(haveNames.map((n) => n.trim().toLowerCase()));
  return tpl.services.filter((s) => ![s.name, ...(s.aliases ?? [])].some((n) => have.has(n.toLowerCase()))).map((s) => s.name);
}
