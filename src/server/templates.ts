import "server-only";
import { db, schema, type Tx } from "@/db";

/**
 * Catálogo inicial para uma empresa nova de drywall.
 * Consumos aproximados de mercado — a empresa pode ajustar tudo no painel.
 */
type Mat = { key: string; name: string; category: string; baseUnit: string; packageSize: number; packageLabel: string; price: number };

const MATERIALS: Mat[] = [
  { key: "placa_st", name: "Placa de drywall ST 12,5mm 1,20 x 1,80 m", category: "Placas", baseUnit: "m2", packageSize: 2.16, packageLabel: "Placa (2,16 m²)", price: 45.9 },
  { key: "placa_ru", name: "Placa de drywall RU (resistente à umidade) 1,20 x 1,80 m", category: "Placas", baseUnit: "m2", packageSize: 2.16, packageLabel: "Placa (2,16 m²)", price: 62.5 },
  { key: "guia48", name: "Perfil guia 48 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 21.9 },
  { key: "montante48", name: "Perfil montante 48 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 26.9 },
  { key: "guia70", name: "Perfil guia 70 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 27.5 },
  { key: "montante70", name: "Perfil montante 70 mm", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 32.9 },
  { key: "f530", name: "Perfil F530 para forro", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 19.9 },
  { key: "tabica", name: "Tabica / cantoneira de borda", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 15.9 },
  { key: "omega", name: "Perfil canaleta ômega", category: "Perfis", baseUnit: "m", packageSize: 3, packageLabel: "Barra 3 m", price: 14.9 },
  { key: "pendural", name: "Regulador / pendural para F530", category: "Acessórios", baseUnit: "un", packageSize: 1, packageLabel: "Unidade", price: 2.9 },
  { key: "tirante", name: "Arame galvanizado nº 10 (tirante)", category: "Acessórios", baseUnit: "un", packageSize: 1, packageLabel: "Unidade", price: 1.9 },
  { key: "ta25", name: "Parafuso placa-metal TA 25 mm", category: "Fixação", baseUnit: "un", packageSize: 1000, packageLabel: "Caixa c/ 1000", price: 39.9 },
  { key: "lb13", name: "Parafuso metal-metal LB 13 mm", category: "Fixação", baseUnit: "un", packageSize: 500, packageLabel: "Caixa c/ 500", price: 28.9 },
  { key: "bucha", name: "Bucha 6 mm com parafuso", category: "Fixação", baseUnit: "un", packageSize: 100, packageLabel: "Pacote c/ 100", price: 18.9 },
  { key: "fita", name: "Fita de papel microperfurada 50 mm", category: "Acabamento", baseUnit: "m", packageSize: 150, packageLabel: "Rolo 150 m", price: 32.9 },
  { key: "massa", name: "Massa para juntas de drywall", category: "Acabamento", baseUnit: "kg", packageSize: 15, packageLabel: "Balde 15 kg", price: 89.9 },
  { key: "la50", name: "Lã de vidro 50 mm", category: "Isolamento", baseUnit: "m2", packageSize: 12.5, packageLabel: "Rolo 12,5 m²", price: 189.0 },
];

type Svc = {
  key: string;
  name: string;
  description: string;
  price: number;
  features: string[];
  /** [nome, descrição, já concluída quando o cliente aceita?] */
  stages: [string, string, boolean?][];
};

const SERVICES: Svc[] = [
  {
    key: "forro",
    name: "Forro de drywall",
    description: "Rebaixamento de teto, sancas e iluminação embutida.",
    price: 65,
    features: ["Rebaixamento simples", "Sanca decorativa", "Iluminação embutida"],
    stages: [
      ["Medição", "Visita técnica e conferência das medidas", true],
      ["Proteção do local", "Proteção de móveis e pisos"],
      ["Estrutura", "Fixação de tabicas, tirantes e perfis F530"],
      ["Fechamento", "Fixação das placas na estrutura"],
      ["Tratamento de juntas", "Fita e massa nas juntas e parafusos"],
      ["Acabamento e limpeza", "Lixamento, conferência e limpeza da obra"],
    ],
  },
  {
    key: "divisoria",
    name: "Parede / divisória de drywall",
    description: "Paredes para escritórios, quartos e ambientes comerciais.",
    price: 85,
    features: ["Parede simples", "Com isolamento acústico", "Vão para porta"],
    stages: [
      ["Medição", "Visita técnica e conferência das medidas", true],
      ["Marcação", "Marcação no piso e no teto"],
      ["Estrutura", "Guias e montantes a cada 60 cm"],
      ["Instalações", "Passagem de elétrica e hidráulica (se houver)"],
      ["Isolamento", "Lã de vidro entre os montantes (se contratado)"],
      ["Fechamento", "Placas nas duas faces"],
      ["Tratamento de juntas", "Fita, massa e cantoneiras"],
      ["Acabamento e limpeza", "Lixamento e limpeza da obra"],
    ],
  },
  {
    key: "revestimento",
    name: "Revestimento de parede",
    description: "Revestimento sobre alvenaria, nichos e painéis.",
    price: 75,
    features: ["Correção de paredes", "Nichos", "Painéis decorativos"],
    stages: [
      ["Medição", "Conferência das medidas e do prumo", true],
      ["Estrutura", "Fixação dos perfis ômega"],
      ["Fechamento", "Fixação das placas"],
      ["Tratamento de juntas", "Fita e massa"],
      ["Acabamento e limpeza", "Lixamento e limpeza"],
    ],
  },
];

/** [chave do material, consumo por m² de serviço, perda %] */
type Rule = [string, number, number];
const KITS: { name: string; description: string; service: string; rules: Rule[] }[] = [
  {
    name: "Parede simples 48 mm",
    description: "Estrutura 48 mm, placa ST nas duas faces, montantes a cada 60 cm.",
    service: "divisoria",
    rules: [
      ["placa_st", 2, 10],
      ["guia48", 0.75, 5],
      ["montante48", 1.7, 10],
      ["ta25", 30, 10],
      ["lb13", 4, 10],
      ["bucha", 1.5, 10],
      ["fita", 3, 10],
      ["massa", 0.9, 10],
    ],
  },
  {
    name: "Parede acústica 70 mm com lã de vidro",
    description: "Estrutura 70 mm, placa ST nas duas faces e lã de vidro 50 mm.",
    service: "divisoria",
    rules: [
      ["placa_st", 2, 10],
      ["guia70", 0.75, 5],
      ["montante70", 1.7, 10],
      ["la50", 1, 5],
      ["ta25", 30, 10],
      ["lb13", 4, 10],
      ["bucha", 1.5, 10],
      ["fita", 3, 10],
      ["massa", 0.9, 10],
    ],
  },
  {
    name: "Parede para área úmida",
    description: "Estrutura 70 mm e placa RU (verde) nas duas faces.",
    service: "divisoria",
    rules: [
      ["placa_ru", 2, 10],
      ["guia70", 0.75, 5],
      ["montante70", 1.7, 10],
      ["ta25", 30, 10],
      ["lb13", 4, 10],
      ["bucha", 1.5, 10],
      ["fita", 3, 10],
      ["massa", 0.9, 10],
    ],
  },
  {
    name: "Forro estruturado F530",
    description: "Forro com perfis F530 a cada 60 cm, tabica no perímetro e placa ST.",
    service: "forro",
    rules: [
      ["placa_st", 1, 10],
      ["f530", 1.7, 10],
      ["tabica", 0.4, 10],
      ["pendural", 1.2, 5],
      ["tirante", 1.2, 5], // um tirante por pendural
      ["ta25", 16, 10],
      ["bucha", 1.3, 10],
      ["fita", 1.5, 10],
      ["massa", 0.5, 10],
    ],
  },
  {
    name: "Revestimento com perfil ômega",
    description: "Placa ST sobre perfis ômega fixados na alvenaria.",
    service: "revestimento",
    rules: [
      ["placa_st", 1, 10],
      ["omega", 1.7, 10],
      ["bucha", 2, 10],
      ["ta25", 16, 10],
      ["fita", 1.5, 10],
      ["massa", 0.5, 10],
    ],
  },
];

export async function applyDrywallTemplate(tx: Tx | typeof db, companyId: string) {
  const matIds: Record<string, string> = {};
  for (const [i, m] of MATERIALS.entries()) {
    const [r] = await tx
      .insert(schema.materials)
      .values({
        companyId,
        sku: `MAT-${String(i + 1).padStart(4, "0")}`,
        name: m.name,
        category: m.category,
        baseUnit: m.baseUnit,
        packageSize: String(m.packageSize),
        packageLabel: m.packageLabel,
        priceCents: Math.round(m.price * 100),
      })
      .returning({ id: schema.materials.id });
    matIds[m.key] = r.id;
  }
  const svcIds: Record<string, string> = {};
  for (const [i, s] of SERVICES.entries()) {
    const [r] = await tx
      .insert(schema.services)
      .values({
        companyId,
        name: s.name,
        description: s.description,
        unit: "m2",
        priceCents: Math.round(s.price * 100),
        features: s.features,
        sortOrder: i,
      })
      .returning({ id: schema.services.id });
    svcIds[s.key] = r.id;
    await tx
      .insert(schema.serviceStages)
      .values(s.stages.map(([name, description, doneOnAccept], j) => ({ companyId, serviceId: r.id, name, description, sortOrder: j, doneOnAccept: !!doneOnAccept })));
  }
  for (const k of KITS) {
    const [r] = await tx
      .insert(schema.kits)
      .values({ companyId, name: k.name, description: k.description, serviceId: svcIds[k.service] })
      .returning({ id: schema.kits.id });
    await tx.insert(schema.kitItems).values(
      k.rules.map(([key, c, w]) => ({ companyId, kitId: r.id, materialId: matIds[key], consumptionPerUnit: String(c), wastePercent: String(w) })),
    );
  }
  return { services: svcIds, materials: matIds };
}

export const DEFAULT_DEPARTMENTS = ["Administrativo", "Comercial", "Financeiro", "RH", "Obras"];

export async function createDefaultDepartments(tx: Tx | typeof db, companyId: string) {
  await tx.insert(schema.departments).values(DEFAULT_DEPARTMENTS.map((name, i) => ({ companyId, name, sortOrder: i })));
}

