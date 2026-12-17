"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/server/action";
import { cn } from "./ui";

type FormAction = (prev: ActionResult<Record<string, unknown>> | null, fd: FormData) => Promise<ActionResult<Record<string, unknown>>>;

const PendingContext = createContext(false);

/**
 * Envia o formulário sem o "reset" automático do React 19,
 * para a pessoa não perder o que digitou quando há um erro.
 */
export function useFormAction<S>(action: (prev: S | null, fd: FormData) => Promise<S>) {
  const [state, run, pending] = useActionState(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>, confirmText?: string) => {
    e.preventDefault();
    if (confirmText && !window.confirm(confirmText)) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => run(fd));
  };
  return { state, onSubmit, pending };
}

export function PendingProvider({ pending, children }: { pending: boolean; children: ReactNode }) {
  return <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>;
}

export function SubmitButton({ children, className = "btn-primary", pendingText = "Salvando...", disabled }: { children: ReactNode; className?: string; pendingText?: string; disabled?: boolean }) {
  const ctxPending = useContext(PendingContext);
  const { pending: formPending } = useFormStatus();
  const pending = ctxPending || formPending;
  return (
    <button type="submit" className={className} disabled={pending || disabled}>
      {pending ? pendingText : children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  success,
  resetOnSuccess,
  refresh = true,
  confirmText,
  render,
  secret,
  resultText,
}: {
  action: FormAction;
  children?: ReactNode;
  className?: string;
  success?: string;
  resetOnSuccess?: boolean;
  refresh?: boolean;
  confirmText?: string;
  /** Só para componentes cliente (funções não podem vir de páginas do servidor). */
  render?: (state: ActionResult<Record<string, unknown>> | null) => ReactNode;
  /** Mostra um valor secreto devolvido pela ação (ex.: senha temporária). Aceita {campo} no rótulo. */
  secret?: { field: string; label: string; fallback?: string };
  /** Texto exibido após sucesso, com {campo} substituído pelo retorno da ação. */
  resultText?: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!state) return;
    setShown(true);
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      if (refresh) router.refresh();
      const t = setTimeout(() => setShown(false), 4000);
      return () => clearTimeout(t);
    }
  }, [state, resetOnSuccess, refresh, router]);

  return (
    <form ref={ref} className={className} onSubmit={(e) => onSubmit(e, confirmText)}>
      <PendingProvider pending={pending}>{children}</PendingProvider>
      <PendingProvider pending={pending}>{render?.(state)}</PendingProvider>
      {state?.ok && secret && (typeof state[secret.field] === "string" ? (
        <SecretReveal label={interp(secret.label, state)} value={state[secret.field] as string} />
      ) : secret.fallback ? (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{interp(secret.fallback, state)}</p>
      ) : null)}
      {state?.ok && resultText && <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{interp(resultText, state)}</p>}
      {shown && state && !state.ok && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {shown && state?.ok && success && (
        <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {success}
        </p>
      )}
    </form>
  );
}

function interp(template: string, data: Record<string, unknown>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => {
    const v = data[k];
    return Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v);
  });
}

/** Botão que dispara uma ação simples (com confirmação opcional). */
export function ActionButton({
  action,
  children,
  className = "btn-secondary",
  confirmText,
  fields = {},
  pendingText = "Aguarde...",
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  confirmText?: string;
  fields?: Record<string, string>;
  pendingText?: string;
}) {
  return (
    <ActionForm action={action} confirmText={confirmText} className="inline">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton className={className} pendingText={pendingText}>
        {children}
      </SubmitButton>
    </ActionForm>
  );
}

/** Mostra uma senha temporária uma única vez, com botão de copiar. */
export function SecretReveal({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
      <div className="font-medium text-amber-900">{label}</div>
      <div className="mt-2 flex items-center gap-2">
        <code className="rounded bg-white px-2 py-1 font-mono text-base tracking-wider text-slate-900 ring-1 ring-amber-200">{value}</code>
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => {
            navigator.clipboard?.writeText(value);
            setCopied(true);
          }}
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      <p className="mt-2 text-xs text-amber-800">Ela não será mostrada de novo. A pessoa vai criar a própria senha no primeiro acesso.</p>
    </div>
  );
}

export function CopyField({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input readOnly value={value} className="input font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className={cn("btn-secondary btn-sm shrink-0")}
        onClick={() => {
          navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copiado!" : label}
      </button>
    </div>
  );
}
