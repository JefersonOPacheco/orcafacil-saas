import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pwaBrand } from "@/server/pwa";
import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { getStats } from "@/server/budgets";
import { themeCssVars } from "@/lib/site-schema";
import { ROLE_LABEL } from "@/lib/budget-status";
import { Icon, MobileNav, type NavItem, BottomNav, SearchShortcut } from "@/components/app-nav";
import { CollapsibleSidebar, UserMenu } from "@/components/app-shell";
import { formatDocument } from "@/lib/br";
import { collaboratorPerms } from "@/server/permissions";
import { companyPlan } from "@/server/plan";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { unreadForCompany } from "@/server/support";
import { logoutAction } from "@/actions/auth";
import { userCompanies } from "@/server/auth";
import { getPlatformBrand } from "@/server/platform-brand";
import { PlatformMark } from "@/components/platform-mark";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const b = await pwaBrand();
  const v = b.iconAssetId ?? "padrao";
  return {
    title: { default: b.name, template: `%s · ${b.name}` },
    manifest: "/api/pwa/manifest",
    appleWebApp: { capable: true, title: b.short, statusBarStyle: "default" },
    icons: { icon: `/api/pwa/icon?size=192&v=${v}`, apple: `/api/pwa/icon?size=180&v=${v}` },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const b = await pwaBrand();
  return { themeColor: b.color, width: "device-width", initialScale: 1 };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCompany();
  const [settings, stats] = await Promise.all([getSettings(ctx.companyId), getStats(ctx)]);
  const toReview = ctx.role === "COLLABORATOR" ? (stats.by.REJECTED?.count ?? 0) : stats.pendingApproval + stats.requests;

  const perms = ctx.role === "COLLABORATOR" ? await collaboratorPerms(ctx.companyId) : { budgets: true, clients: true, projectUpdates: true };
  const items: NavItem[] = [{ href: "/app", label: "Painel", icon: "home" }];
  if (perms.budgets) items.push({ href: "/app/orcamentos", label: "Orçamentos", icon: "doc", badge: toReview });
  if (perms.clients) items.push({ href: "/app/clientes", label: "Clientes", icon: "users" });
  const plan = await companyPlan(ctx.companyId);
  if (plan.features.projects) items.push({ href: "/app/obras", label: "Obras", icon: "build" }, { href: "/app/agenda", label: ctx.role === "COLLABORATOR" ? "Minha agenda" : "Agenda", icon: "calendar" });
  if (ctx.role !== "COLLABORATOR" && plan.features.performance) items.push({ href: "/app/desempenho", label: "Desempenho", icon: "chart" });
  if (ctx.role === "OWNER") {
    items.push(
      { href: "/app/catalogo", label: "Serviços e materiais", icon: "box" },
      { href: "/app/equipe", label: "Equipe", icon: "team" },
      { href: "/app/empresa", label: "Configurações da empresa", icon: "gear" },
      { href: "/app/site", label: plan.siteEnabled ? "Meu site e marca" : "Minha marca", icon: "site" },
    );
  }
  if (ctx.role === "OWNER") items.push({ href: "/app/plano", label: "Meu plano", icon: "star" }, { href: "/app/indicacao", label: "Indique e ganhe", icon: "gift" });
  const supportUnread = await unreadForCompany(ctx.companyId);
  const [companies, platform] = await Promise.all([userCompanies(ctx.userId), getPlatformBrand()]);
  items.push({ href: "/app/ajuda", label: "Central de ajuda", icon: "book" }, { href: "/app/suporte", label: "Suporte", icon: "chat", badge: supportUnread });

  // No celular o menu também leva à conta e à plataforma (no computador, ficam no menu da pessoa, no topo).
  const mobileItems: NavItem[] = [...items, { href: "/app/perfil", label: "Minha conta", icon: "user" }];
  if (ctx.user.isPlatformAdmin) mobileItems.push({ href: "/plataforma", label: "Plataforma", icon: "shield" });
  const userLinks = [
    { href: "/app/perfil", label: "Minha conta" },
    ...(plan.siteEnabled ? [{ href: `/${ctx.companySlug}`, label: "Ver site da empresa", external: true }] : []),
    ...(ctx.user.isPlatformAdmin ? [{ href: "/plataforma", label: "Plataforma (dono do OrçaFácil)" }] : []),
  ];
  const switchHref = companies.length > 1 ? "/escolher-empresa" : undefined;
  const doc = formatDocument(settings.business.document);
  const accent = platform.color;
  // Atalhos do rodapé no celular: até 4 telas principais + botão de novo orçamento.
  const pick = (h: string) => items.find((i) => i.href === h);
  const bottomItems = ["/app", "/app/orcamentos", "/app/obras", "/app/clientes", "/app/agenda"].map(pick).filter((i): i is NavItem => !!i).slice(0, 3);
  bottomItems.push({ href: "/app/busca", label: "Buscar", icon: "search" });
  const shortLabel: Record<string, string> = { "/app": "Início", "/app/agenda": "Agenda" };
  const bottom = bottomItems.map((i) => ({ ...i, label: shortLabel[i.href] ?? i.label }));

  return (
    <div style={themeCssVars(settings.theme) as React.CSSProperties} className="min-h-screen bg-slate-50">
      <RefreshOnFocus />
      <SearchShortcut />
      {/* Sem efeito de vidro (backdrop-blur) aqui: ele prende a gaveta do menu do celular dentro do topo. */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white">
        {/* Linha fina na cor da marca do OrçaFácil */}
        <div className="h-[3px]" style={{ background: `linear-gradient(90deg, ${accent}, color-mix(in srgb, ${accent} 45%, #ffffff))` }} />
        <div className="flex h-16 items-center gap-2 px-3 sm:gap-4 sm:px-5">
          <div className="lg:hidden">
            <MobileNav
              items={mobileItems}
              userName={ctx.user.name}
              roleLabel={ROLE_LABEL[ctx.role]}
              siteHref={plan.siteEnabled ? `/${ctx.companySlug}` : undefined}
              logout={logoutAction}
              companyName={ctx.companyName}
              switchHref={switchHref}
            />
          </div>
          <Link href="/app" className="shrink-0" aria-label={`${platform.name} — início`}>
            <PlatformMark brand={platform} />
          </Link>
          <form action="/app/busca" role="search" className="ml-2 hidden max-w-md flex-1 md:block lg:ml-10">
            <label className="relative block">
              <span className="sr-only">Buscar</span>
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="busca-topo"
                name="q"
                type="search"
                placeholder="Buscar clientes, orçamentos, obras…  (tecla /)"
                className="h-10 w-full rounded-full border border-transparent bg-slate-100 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:bg-slate-200/60 focus:border-slate-300 focus:bg-white focus:ring-4 focus:ring-slate-100"
              />
            </label>
          </form>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <div className="hidden items-center gap-2.5 rounded-full border border-slate-200 py-1 pl-1 pr-4 sm:flex">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600">
                <Icon name="briefcase" className="h-4 w-4" />
              </span>
              <div className="min-w-0 max-w-[150px] leading-tight lg:max-w-[220px]">
                <div className="truncate text-[13px] font-semibold text-slate-900" title={ctx.companyName}>
                  {ctx.companyName}
                </div>
                <div className="truncate text-[11px] text-slate-500">{doc || ROLE_LABEL[ctx.role]}</div>
              </div>
              {switchHref && (
                <Link href={switchHref} className="ml-1 rounded-full px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                  Trocar
                </Link>
              )}
            </div>
            <Link href="/app/ajuda" className="relative grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Central de ajuda" title="Central de ajuda">
              <Icon name="help" className="h-5 w-5" />
              {supportUnread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
            </Link>
            <UserMenu name={ctx.user.name} email={ctx.user.email} roleLabel={`${ROLE_LABEL[ctx.role]} · ${ctx.companyName}`} links={userLinks} logout={logoutAction} accent={accent} />
          </div>
        </div>
      </header>
      <div className="lg:flex">
        <CollapsibleSidebar
          items={items}
          header={
            settings.logoAssetId ? (
              <div className="border-b border-slate-100 px-5 py-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/assets/${settings.logoAssetId}`} alt={ctx.companyName} className="h-9 max-w-[190px] object-contain" />
              </div>
            ) : undefined
          }
        />
        <main className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
      <BottomNav items={bottom} newHref={perms.budgets ? "/app/orcamentos/novo" : undefined} />
    </div>
  );
}
