import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm, SubmitButton } from "@/components/forms";
import { setupAction } from "@/actions/platform";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instalação", robots: { index: false } };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  if (!process.env.SETUP_TOKEN) notFound();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users).where(eq(schema.users.isPlatformAdmin, true));
  if (Number(n) > 0) notFound();
  const { codigo = "" } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-md p-7">
        <h1 className="text-xl font-bold">Instalação do OrçaFácil</h1>
        <p className="mt-1 text-sm text-slate-500">Crie a conta do dono da plataforma. Esta página some depois de usada.</p>
        <ActionForm action={setupAction} className="mt-6 space-y-4">
          <label className="block">
            <span className="label">Código de instalação</span>
            <input name="token" defaultValue={codigo} required className="input font-mono" />
            <span className="mt-1 block text-xs text-slate-500">O valor de SETUP_TOKEN configurado na Vercel.</span>
          </label>
          <label className="block">
            <span className="label">Seu nome</span>
            <input name="name" required className="input" />
          </label>
          <label className="block">
            <span className="label">Seu e-mail</span>
            <input name="email" type="email" required className="input" />
          </label>
          <label className="block">
            <span className="label">Senha (mín. 10 caracteres, letras e números)</span>
            <input name="password" type="password" required minLength={10} autoComplete="new-password" className="input" />
          </label>
          <label className="block">
            <span className="label">Repita a senha</span>
            <input name="confirm" type="password" required autoComplete="new-password" className="input" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="demo" defaultChecked className="h-4 w-4" /> Criar uma empresa de demonstração (/demo) para eu testar
          </label>
          <SubmitButton className="btn-primary w-full">Instalar</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
