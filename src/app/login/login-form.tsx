"use client";

import { loginAction } from "@/actions/auth";
import Link from "next/link";
import { PendingProvider, SubmitButton, useFormAction } from "@/components/forms";
import { PasswordInput } from "@/components/password-input";

export function LoginForm() {
  const { state, onSubmit, pending } = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block">
        <span className="label">E-mail</span>
        <input name="email" type="email" autoComplete="email" required className="input" />
      </label>
      <label className="block">
        <span className="flex items-center justify-between">
          <span className="label">Senha</span>
          <Link href="/esqueci-senha" className="mb-1 text-xs font-medium text-brand hover:underline">
            Esqueci minha senha
          </Link>
        </span>
        <PasswordInput name="password" autoComplete="current-password" required />
      </label>
      {state && !state.ok && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <PendingProvider pending={pending}>
        <SubmitButton className="btn-primary w-full py-2.5" pendingText="Entrando...">
          Entrar
        </SubmitButton>
      </PendingProvider>
    </form>
  );
}
