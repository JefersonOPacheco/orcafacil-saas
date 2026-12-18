import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth";
import { logoutAction } from "@/actions/auth";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { unreadForPlatform } from "@/server/support";
import { getPlatformBrand } from "@/server/platform-brand";

export const dynamic = "force-dynamic";

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePlatformAdmin();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.platformLeads).where(eq(schema.platformLeads.status, "NEW"));
  const newLeads = Number(n);
  const openTickets = await unreadForPlatform();
  const brand = await getPlatformBrand();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-4">
          {/* Linha 1: marca + pessoa */}
          <div className="flex h-14 items-center justify-between gap-3">
            <Link href="/plataforma" className="min-w-0 truncate font-semibold">
              {brand.name} <span className="font-normal text-slate-400">· Plataforma</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2 text-sm">
              {s.company && (
                <Link href="/app" className="hidden rounded px-2 py-1 text-slate-300 hover:bg-white/10 hover:text-white md:inline">
                  ← Voltar para {s.company.companyName}
                </Link>
              )}
              <span className="hidden text-slate-400 lg:inline">{s.user.name}</span>
              <form action={logoutAction}>
                <button className="rounded px-2 py-1 text-slate-300 hover:bg-white/10 hover:text-white">Sair</button>
              </form>
            </div>
          </div>
          {/* Linha 2: menu (no celular, arrasta para o lado) */}
          <nav className="-mx-4 flex gap-1 overflow-x-auto px-3 pb-2 text-sm [scrollbar-width:none]">
            {(
              [
                ["/plataforma", "Empresas", 0],
                ["/plataforma/interessados", "Interessados", newLeads],
                ["/plataforma/chamados", "Chamados", openTickets],
                ["/plataforma/vitrine", "Página de vendas", 0],
              ] as const
            ).map(([href, label, badge]) => (
              <Link key={href} href={href} className="whitespace-nowrap rounded-full px-3 py-1.5 text-slate-300 hover:bg-white/10 hover:text-white">
                {label}
                {badge > 0 && <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs text-white">{badge}</span>}
              </Link>
            ))}
            {s.company && (
              <Link href="/app" className="whitespace-nowrap rounded-full px-3 py-1.5 text-slate-300 hover:bg-white/10 hover:text-white md:hidden">
                ← Voltar para {s.company.companyName}
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
