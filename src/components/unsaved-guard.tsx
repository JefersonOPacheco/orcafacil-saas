"use client";

import { useEffect, useRef } from "react";

const MSG = "Você tem alterações que ainda não foram salvas. Sair mesmo assim?";

/**
 * Avisa antes de sair de um formulário preenchido pela metade (fechar a aba, recarregar ou clicar num menu).
 * Use: const guard = useUnsavedGuard(); <div onInput={guard.mark} onChange={guard.mark}> … guard.clear() antes de navegar ao salvar.
 */
export function useUnsavedGuard() {
  const dirty = useRef(false);
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (!dirty.current || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
      if (!window.confirm(MSG)) {
        e.preventDefault();
        e.stopPropagation();
      } else dirty.current = false;
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return {
    mark: () => {
      dirty.current = true;
    },
    clear: () => {
      dirty.current = false;
    },
  };
}
