import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getPublicSite } from "@/server/public-site";
import { themeCssVars } from "@/lib/site-schema";
import { LoginForm } from "./login-form";

// O app instalável começa no login (o mesmo manifesto do painel).
export const metadata: Metadata = { title: "Entrar", robots: { index: false }, manifest: "/api/pwa/manifest", appleWebApp: { capable: true, title: "OrçaFácil" }, icons: { icon: "/api/pwa/icon?size=192", apple: "/api/pwa/icon?size=180" } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string; empresa?: string; senha?: string }> }) {
  const s = await getSession();
  if (s && !s.user.mustChangePassword) redirect(s.company ? "/app" : s.user.isPlatformAdmin ? "/plataforma" : "/login");
  const { erro, empresa, senha } = await searchParams;
  // Vindo do site de uma empresa: mostra a marca dela na tela de login.
  const site = empresa ? await getPublicSite(empresa) : null;
  const logo = site?.settings.logoAssetId ? `/api/assets/${site.settings.logoAssetId}` : null;

  return (
    <main
      style={site ? (themeCssVars(site.settings.theme) as React.CSSProperties) : undefined}
      className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4"
    >
      <div className="w-full max-w-sm">
        {site ? (
          <Link href={`/${site.company.slug}`} className="mb-8 flex items-center justify-center gap-2 text-xl font-bold text-slate-900">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={site.company.name} className="h-12 max-w-[220px] object-contain" />
            ) : (
              <>
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-brand-contrast">{site.company.name.charAt(0).toUpperCase()}</span>
                {site.company.name}
              </>
            )}
          </Link>
        ) : (
          <Link href="/" className="mb-8 flex items-center justify-center gap-2 text-xl font-bold text-slate-900">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-brand-contrast">O</span>
            OrçaFácil
          </Link>
        )}
        <div className="card p-7">
          <h1 className="text-lg font-semibold">{site ? "Área da equipe" : "Entrar"}</h1>
          <p className="mt-1 text-sm text-slate-500">{site ? `Acesso para a equipe da ${site.company.name}.` : "Acesse o painel da sua empresa."}</p>
          {senha === "redefinida" && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Senha alterada! Entre com a nova senha.</p>}
          {erro === "sem-empresa" && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Sua conta não tem acesso a uma empresa ativa.</p>}
          <LoginForm />
        </div>
        {site && (
          <p className="mt-3 text-center text-xs">
            <Link href={`/${site.company.slug}`} className="text-slate-500 hover:text-slate-800">
              ← Voltar para o site
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
