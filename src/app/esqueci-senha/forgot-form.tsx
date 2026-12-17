"use client";

import { forgotPasswordAction } from "@/actions/auth";
import { PendingProvider, SubmitButton, useFormAction } from "@/components/forms";

export function ForgotForm() {
  const { state, onSubmit, pending } = useFormAction(forgotPasswordAction);
  if (state?.ok) {
    return (
      <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <strong>Pronto!</strong> Se esse e-mail tiver uma conta, você vai receber o link em alguns minutos. Confira também a caixa de spam.
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="block">
        <span className="label">E-mail</span>
        <input name="email" type="email" autoComplete="email" required className="input" />
      </label>
      {state && !state.ok && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <PendingProvider pending={pending}>
        <SubmitButton className="btn-primary w-full py-2.5" pendingText="Enviando...">
          Enviar link
        </SubmitButton>
      </PendingProvider>
    </form>
  );
}
