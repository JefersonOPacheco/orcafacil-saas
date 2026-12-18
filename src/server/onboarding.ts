import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getSettings } from "./settings";
import { themeSchema } from "@/lib/site-schema";

export type Step = { key: string; label: string; help: string; href: string; done: boolean };

/** Passos para a empresa deixar o sistema pronto para vender. */
export async function getOnboarding(companyId: string): Promise<Step[]> {
  const s = await getSettings(companyId);
  const defaults = themeSchema.parse({});
  const [counts] = await db.execute<{ members: number; portfolio: number; sent: number; site: boolean }>(sql`
    select
      (select site_enabled from companies where id = ${companyId}) as site,
      (select count(*) from memberships where company_id = ${companyId} and active)::int as members,
      (select count(*) from portfolio_items where company_id = ${companyId} and active)::int as portfolio,
      (select count(*) from budgets where company_id = ${companyId} and sent_at is not null)::int as sent
  `).then((r) => r.rows);
  const site = counts.site !== false;
  const steps: Step[] = [
    { key: "logo", label: "Envie o logo da empresa", help: site ? "Aparece no site, no painel e nas propostas." : "Aparece no painel e nas propostas.", href: "/app/site?aba=marca", done: !!s.logoAssetId },
    {
      key: "cores",
      label: "Escolha as cores da marca",
      help: site ? "Deixe o site com a cara da sua empresa." : "Deixe as propostas com a cara da sua empresa.",
      href: "/app/site?aba=marca",
      done: s.theme.primary !== defaults.primary || s.theme.accent !== defaults.accent,
    },
    {
      key: "contato",
      label: "Cadastre o WhatsApp e o contato",
      help: site ? "Os clientes chamam direto pelo site e pela proposta." : "O cliente chama a empresa direto pela proposta.",
      href: site ? "/app/site?aba=textos" : "/app/site?aba=contato",
      done: !!s.content.contact.whatsapp,
    },
    { key: "fotos", label: "Coloque fotos de trabalhos", help: "Foto do topo do site ou do portfólio passa confiança.", href: "/app/site?aba=imagens", done: !!s.heroAssetId || Number(counts.portfolio) > 0 },
    { key: "dados", label: "Preencha os dados para as propostas", help: "Razão social, CNPJ e condições de pagamento.", href: "/app/empresa", done: !!(s.business.document || s.business.legalName) },
    { key: "equipe", label: "Convide a sua equipe", help: "Cada pessoa recebe o acesso por e-mail.", href: "/app/equipe", done: Number(counts.members) > 1 },
    { key: "proposta", label: "Envie a primeira proposta", help: "O cliente recebe o link e assina pelo celular.", href: "/app/orcamentos/novo", done: Number(counts.sent) > 0 },
  ];
  // Sem site contratado, não há fotos de site para colocar.
  return site ? steps : steps.filter((x) => x.key !== "fotos");
}
