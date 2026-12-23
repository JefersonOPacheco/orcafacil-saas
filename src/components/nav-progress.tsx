"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Barrinha no topo enquanto a próxima página carrega (aparece ao clicar num link interno).
 * Não usa loading.tsx de propósito: ele atrapalhava a atualização da tela depois de ações (ex.: enviar fotos).
 */
export function NavProgress() {
  const path = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => setActive(false), [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setActive(true);
    };
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (f.method === "get" && !e.defaultPrevented) setActive(true);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 12000);
    return () => clearTimeout(t);
  }, [active]);

  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden" role="progressbar" aria-label="Carregando">
      <div className="nav-progress-bar h-full w-1/3 bg-brand" />
    </div>
  );
}
