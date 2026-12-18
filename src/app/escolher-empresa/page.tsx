import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, userCompanies } from "@/server/auth";
import { getPlatformBrand } from "@/server/platform-brand";
import { themeCssVars, themeSchema } from "@/lib/site-schema";
import { ROLE_LABEL } from "@/lib/budget-status";
import { PlatformMark } from "@/components/platform-mark";
import { ActionButton } from "@/components/forms";
import { chooseCompanyAction, logoutAction } from "@/actions/auth";

export const metadata = { title: "Escolha a empresa", robots: { index: false } };

/** Para quem trabalha em mais de uma empresa (ou o dono da plataforma). */
export default async function ChooseCompanyPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.mustChangePassword) redirect("/trocar-senha");
  const [list, brand] = await Promise.all([userCompanies(s.user.id), getPlatformBrand()]);
  if (list.length === 1 && !s.user.isPlatformAdmin) redirect("/app");
  return (
    <main style={themeCssVars(themeSchema.parse({ primary: brand.color })) as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <PlatformMark brand={brand} size="lg" />
        </div>
        <div className="card p-7">
          <h1 className="text-lg font-semibold">Olá, {s.user.name.split(" ")[0]}! Em qual empresa quer entrar?</h1>
          <p className="mt-1 text-sm text-slate-500">Dá para trocar depois pelo menu, em “Trocar de empresa”.</p>
          <ul className="mt-5 space-y-2">
            {list.map((c) => (
              <li key={c.companyId}>
                <ActionButton action={chooseCompanyAction} fields={{ companyId: c.companyId }} className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left hover:border-brand hover:bg-brand/5">
                  <span>
                    <span className="block font-medium text-slate-900">{c.name}</span>
                    <span className="text-xs text-slate-500">{ROLE_LABEL[c.role]}</span>
                  </span>
                  <span aria-hidden className="text-slate-400">→</span>
                </ActionButton>
              </li>
            ))}
          </ul>
          {s.user.isPlatformAdmin && (
            <Link href="/plataforma" className="btn-secondary mt-4 w-full">
              Ir para a plataforma
            </Link>
          )}
          {list.length === 0 && !s.user.isPlatformAdmin && <p className="mt-4 text-sm text-amber-700">Sua conta não tem acesso a uma empresa ativa.</p>}
        </div>
        <form action={logoutAction} className="mt-3 text-center">
          <button className="text-xs text-slate-500 hover:text-slate-800">Sair</button>
        </form>
      </div>
    </main>
  );
}
