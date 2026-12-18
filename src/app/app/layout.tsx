import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { InstallApp } from "@/components/install-app";
import { pwaBrand } from "@/server/pwa";
import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { getStats } from "@/server/budgets";
import { themeCssVars } from "@/lib/site-schema";
import { ROLE_LABEL } from "@/lib/budget-status";
import { MobileNav, SidebarNav, type NavItem } from "@/components/app-nav";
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
  if (ctx.role === "OWNER") items.push({ href: "/app/plano", label: "Meu plano", icon: "star" });
  const supportUnread = await unreadForCompany(ctx.companyId);
  const [companies, platform] = await Promise.all([userCompanies(ctx.userId), getPlatformBrand()]);
  if (companies.length > 1) items.push({ href: "/escolher-empresa", label: "Trocar de empresa", icon: "swap" });
  items.push({ href: "/app/suporte", label: "Suporte", icon: "help", badge: supportUnread });
  items.push({ href: "/app/perfil", label: "Minha conta", icon: "user" });
  if (ctx.user.isPlatformAdmin) items.push({ href: "/plataforma", label: "Plataforma", icon: "shield" });

  return (
    <div style={themeCssVars(settings.theme) as React.CSSProperties} className="min-h-screen lg:flex">
      <RefreshOnFocus />
      <aside className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-14 items-center justify-between gap-2 px-4 lg:h-auto lg:py-4">
          <Link href="/app" className="flex min-w-0 items-center gap-2">
            {settings.logoAssetId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/assets/${settings.logoAssetId}`} alt={ctx.companyName} className="h-9 max-w-[200px] object-contain" />
            ) : (
              <>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-brand-contrast">{ctx.companyName.charAt(0).toUpperCase()}</span>
                <span className="truncate text-sm font-semibold">{ctx.companyName}</span>
              </>
            )}
          </Link>
          <div className="lg:hidden">
            <MobileNav items={items} userName={ctx.user.name} roleLabel={ROLE_LABEL[ctx.role]} siteHref={plan.siteEnabled ? `/${ctx.companySlug}` : undefined} logout={logoutAction} />
          </div>
        </div>
        <div className="hidden flex-1 overflow-y-auto px-3 lg:block">
          <SidebarNav items={items} />
        </div>
        <div className="hidden px-3 pb-3 lg:block">
          <InstallApp />
        </div>
        <div className="hidden border-t border-slate-100 p-4 lg:block">
          <div className="truncate text-sm font-medium">{ctx.user.name}</div>
          <div className="text-xs text-slate-500">{ROLE_LABEL[ctx.role]}</div>
          <div className="mt-3 flex items-center gap-2">
            {plan.siteEnabled ? (
              <Link href={`/${ctx.companySlug}`} target="_blank" className="btn-secondary btn-sm flex-1">
                Ver site
              </Link>
            ) : (
              <span className="flex-1" />
            )}
            <form action={logoutAction}>
              <button className="btn-ghost btn-sm">Sair</button>
            </form>
          </div>
          <a href="/" target="_blank" rel="noopener" className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-600" title={platform.name}>
            <span>Feito com</span>
            <PlatformMark brand={platform} size="sm" />
          </a>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
