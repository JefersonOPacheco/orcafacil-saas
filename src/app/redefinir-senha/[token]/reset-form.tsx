"use client";

import { useState } from "react";
import { resetPasswordWithTokenAction } from "@/actions/auth";
import { PendingProvider, SubmitButton, useFormAction } from "@/components/forms";
import { PasswordInput } from "@/components/password-input";

export function ResetForm({ token }: { token: string }) {
  const [bound] = useState(() => resetPasswordWithTokenAction.bind(null, token));
  const { state, onSubmit, pending } = useFormAction(bound);
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block">
        <span className="label">Nova senha</span>
        <PasswordInput name="password" autoComplete="new-password" minLength={8} required />
        <span className="mt-1 block text-xs text-slate-500">Mínimo de 8 caracteres, com letras e números.</span>
      </label>
      <label className="block">
        <span className="label">Repita a nova senha</span>
        <PasswordInput name="confirm" autoComplete="new-password" required />
      </label>
      {state && !state.ok && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <PendingProvider pending={pending}>
        <SubmitButton className="btn-primary w-full py-2.5">Salvar nova senha</SubmitButton>
      </PendingProvider>
    </form>
  );
}
