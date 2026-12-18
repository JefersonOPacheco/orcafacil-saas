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
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-1 overflow-x-auto">
            <Link href="/plataforma" className="mr-3 whitespace-nowrap font-semibold">
              {brand.name} · Plataforma
            </Link>
            <Link href="/plataforma" className="whitespace-nowrap rounded px-2 py-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
              Empresas
            </Link>
            <Link href="/plataforma/interessados" className="whitespace-nowrap rounded px-2 py-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
              Interessados{newLeads > 0 && <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs text-white">{newLeads}</span>}
            </Link>
            <Link href="/plataforma/chamados" className="whitespace-nowrap rounded px-2 py-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
              Chamados{openTickets > 0 && <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs text-white">{openTickets}</span>}
            </Link>
            <Link href="/plataforma/vitrine" className="whitespace-nowrap rounded px-2 py-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white">
              Página de vendas
            </Link>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {s.company && (
              <Link href="/app" className="text-slate-300 hover:text-white">
                Voltar para {s.company.companyName}
              </Link>
            )}
            <span className="text-slate-400">{s.user.name}</span>
            <form action={logoutAction}>
              <button className="rounded px-2 py-1 text-slate-300 hover:bg-white/10 hover:text-white">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
