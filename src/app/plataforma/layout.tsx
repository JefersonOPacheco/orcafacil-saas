import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth";
import { logoutAction } from "@/actions/auth";

export const dynamic = "force-dynamic";

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePlatformAdmin();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/plataforma" className="font-semibold">
            OrçaFácil · Plataforma
          </Link>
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
