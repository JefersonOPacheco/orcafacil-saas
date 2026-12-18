import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { getPublicSite } from "@/server/public-site";
import { getPlatformBrand } from "@/server/platform-brand";
import { themeCssVars, themeSchema } from "@/lib/site-schema";
import { PlatformMark } from "@/components/platform-mark";
import { LoginForm } from "./login-form";

// O app instalável começa no login (o mesmo manifesto do painel).
export const metadata: Metadata = { title: "Entrar", robots: { index: false }, manifest: "/api/pwa/manifest", icons: { icon: "/api/pwa/icon?size=192", apple: "/api/pwa/icon?size=180" } };

/** Login único da plataforma: todos entram aqui, com a marca do OrçaFácil, e cada um cai na sua empresa. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string; empresa?: string; senha?: string }> }) {
  const s = await getSession();
  if (s && !s.user.mustChangePassword) redirect(s.company ? "/app" : s.user.isPlatformAdmin ? "/plataforma" : "/login");
  const { erro, empresa, senha } = await searchParams;
  const brand = await getPlatformBrand();
  // Vindo do site de uma empresa: só o link de volta para o site dela.
  const site = empresa ? await getPublicSite(empresa) : null;
  const backToSite = site?.company.siteEnabled ? site.company : null;

  return (
    <main style={themeCssVars(themeSchema.parse({ primary: brand.color })) as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center">
          <PlatformMark brand={brand} size="lg" />
        </Link>
        <div className="card p-7">
          <h1 className="text-lg font-semibold">Entrar</h1>
          <p className="mt-1 text-sm text-slate-500">Use o seu e-mail e a sua senha. Você entra direto no sistema da sua empresa.</p>
          {senha === "redefinida" && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Senha alterada! Entre com a nova senha.</p>}
          {erro === "sem-empresa" && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Sua conta não tem acesso a uma empresa ativa.</p>}
          <LoginForm />
        </div>
        {backToSite ? (
          <p className="mt-3 text-center text-xs">
            <Link href={`/${backToSite.slug}`} className="text-slate-500 hover:text-slate-800">
              ← Voltar para o site da {backToSite.name}
            </Link>
          </p>
        ) : (
          brand.tagline && <p className="mt-4 text-center text-xs text-slate-400">{brand.tagline}</p>
        )}
      </div>
    </main>
  );
}
