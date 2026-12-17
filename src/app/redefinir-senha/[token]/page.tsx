import type { Metadata } from "next";
import Link from "next/link";
import { checkResetToken } from "@/server/password-reset";
import { ResetForm } from "./reset-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nova senha", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await checkResetToken(token);
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4">
      <div className="card w-full max-w-sm p-7">
        {info ? (
          <>
            <h1 className="text-lg font-semibold">Crie uma nova senha</h1>
            <p className="mt-1 text-sm text-slate-500">Para {info.email}</p>
            <ResetForm token={token} />
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Link expirado</h1>
            <p className="mt-2 text-sm text-slate-600">Este link já foi usado ou passou de 1 hora. Peça um novo.</p>
            <Link href="/esqueci-senha" className="btn-primary mt-5 w-full">
              Pedir novo link
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
