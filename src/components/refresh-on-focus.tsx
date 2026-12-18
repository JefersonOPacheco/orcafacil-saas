"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Ao voltar para a aba ou abrir o app de novo, busca os dados atualizados.
 * Evita que alguém continue vendo um orçamento que outra pessoa já excluiu ou mudou.
 */
export function RefreshOnFocus({ afterSeconds = 15 }: { afterSeconds?: number }) {
  const router = useRouter();
  const hiddenAt = useRef<number | null>(null);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > afterSeconds * 1000) {
        hiddenAt.current = null;
        router.refresh();
      }
    };
    // Página restaurada do histórico do navegador (botão voltar) também é atualizada.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onShow);
    };
  }, [router, afterSeconds]);
  return null;
}
