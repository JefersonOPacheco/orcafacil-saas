import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Esqueci minha senha", robots: { index: false } };

export default function ForgotPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="card p-7">
          <h1 className="text-lg font-semibold">Esqueci minha senha</h1>
          <p className="mt-1 text-sm text-slate-500">Digite o e-mail que você usa para entrar. Enviaremos um link para criar uma nova senha.</p>
          <ForgotForm />
        </div>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="text-slate-500 hover:text-slate-800">
            ← Voltar para o login
          </Link>
        </p>
      </div>
    </main>
  );
}
