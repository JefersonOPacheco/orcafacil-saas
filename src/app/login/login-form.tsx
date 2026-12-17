"use client";

import { loginAction } from "@/actions/auth";
import { PendingProvider, SubmitButton, useFormAction } from "@/components/forms";

export function LoginForm() {
  const { state, onSubmit, pending } = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block">
        <span className="label">E-mail</span>
        <input name="email" type="email" autoComplete="email" required className="input" />
      </label>
      <label className="block">
        <span className="label">Senha</span>
        <input name="password" type="password" autoComplete="current-password" required className="input" />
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
