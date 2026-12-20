"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Erro inesperado em qualquer tela: mensagem em português e botão para tentar de novo. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-2xl text-amber-600" aria-hidden>
          !
        </div>
        <h1 className="mt-4 text-lg font-semibold text-slate-900">Ops, algo deu errado nesta tela</h1>
        <p className="mt-2 text-sm text-slate-600">
          Pode ter sido uma falha de internet. Tente de novo; se continuar, abra um chamado no suporte contando o que você estava fazendo.
        </p>
        {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">Código: {error.digest}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={reset} className="btn-primary">
            Tentar de novo
          </button>
          <Link href="/app" className="btn-secondary">
            Ir para o painel
          </Link>
        </div>
      </div>
    </main>
  );
}
