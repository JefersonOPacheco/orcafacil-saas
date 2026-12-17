import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { changePasswordAction } from "@/actions/auth";

export const metadata: Metadata = { title: "Criar senha" };

export default async function ChangePasswordPage() {
  const s = await requireUser();
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-sm p-7">
        <h1 className="text-lg font-semibold">{s.user.mustChangePassword ? "Crie sua senha" : "Trocar senha"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Olá, {s.user.name.split(" ")[0]}. {s.user.mustChangePassword ? "Por segurança, troque a senha temporária antes de continuar." : ""}
        </p>
        <ActionForm action={changePasswordAction} className="mt-6 space-y-4" success="Senha alterada.">
          {!s.user.mustChangePassword && (
            <label className="block">
              <span className="label">Senha atual</span>
              <input name="current" type="password" autoComplete="current-password" required className="input" />
            </label>
          )}
          <label className="block">
            <span className="label">Nova senha</span>
            <input name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
            <span className="mt-1 block text-xs text-slate-500">Mínimo de 8 caracteres, com letras e números.</span>
          </label>
          <label className="block">
            <span className="label">Repita a nova senha</span>
            <input name="confirm" type="password" autoComplete="new-password" required className="input" />
          </label>
          <SubmitButton className="btn-primary w-full">Salvar senha</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
