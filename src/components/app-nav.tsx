"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "./ui";
import { InstallApp } from "./install-app";

export type NavItem = { href: string; label: string; icon: string; badge?: number };

const ICONS: Record<string, string> = {
  home: "M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2",
  gift: "M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z",
  book: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M8 7h7M8 11h5",
  chat: "M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12zM8 11h.01M12 11h.01M16 11h.01",
  help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17h.01",
  swap: "M7 7h13l-3-3M17 17H4l3 3",
  briefcase: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M9 13h6M9 17h6",
  users: "M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6zM22 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8",
  build: "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6",
  box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  team: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75",
  site: "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18",
  user: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
};

export function Icon({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICONS[name] ?? ICONS.doc} />
    </svg>
  );
}

function NavList({ items, onNavigate, compact }: { items: NavItem[]; onNavigate?: () => void; compact?: boolean }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          onClick={onNavigate}
          title={compact ? i.label : undefined}
          aria-label={compact ? i.label : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition lg:py-2",
            compact && "justify-center px-0 lg:py-2.5",
            isActive(i.href) ? "bg-brand/10 text-brand" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
          )}
        >
          <Icon name={i.icon} className={compact ? "h-5 w-5" : "h-4 w-4"} />
          {!compact && <span className="flex-1">{i.label}</span>}
          {!!i.badge &&
            (compact ? (
              <span className="absolute right-2 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
            ) : (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">{i.badge}</span>
            ))}
        </Link>
      ))}
    </nav>
  );
}

/** Menu lateral fixo (computador). */
export function SidebarNav({ items, compact }: { items: NavItem[]; compact?: boolean }) {
  return <NavList items={items} compact={compact} />;
}

/** Menu do celular/tablet: abre uma gaveta por cima da página, sem empurrar o cabeçalho. */
export function MobileNav({
  items,
  userName,
  roleLabel,
  siteHref,
  logout,
  companyName,
  switchHref,
}: {
  items: NavItem[];
  userName: string;
  roleLabel: string;
  siteHref?: string;
  logout: () => Promise<void>;
  companyName?: string;
  switchHref?: string;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const pending = items.reduce((s, i) => s + (i.badge ?? 0), 0);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="relative grid h-10 w-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100"
        onClick={() => setOpen(true)}
        aria-label="Abrir menu"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        {pending > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{userName}</div>
                <div className="text-xs text-slate-500">{roleLabel}</div>
              </div>
              <button type="button" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => setOpen(false)} aria-label="Fechar menu">
                ✕
              </button>
            </div>
            {companyName && (
              <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <Icon name="briefcase" className="h-5 w-5 shrink-0 text-slate-500" />
                <div className="min-w-0 flex-1 truncate text-sm font-semibold uppercase tracking-wide text-slate-800">{companyName}</div>
                {switchHref && (
                  <Link href={switchHref} className="text-sm font-semibold text-brand underline" onClick={() => setOpen(false)}>
                    Trocar
                  </Link>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-3">
              <form action="/app/busca" className="mb-3">
                <label className="relative block">
                  <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input name="q" type="search" placeholder="Buscar clientes, orçamentos, obras…" className="input pl-9" />
                </label>
              </form>
              <NavList items={items} onNavigate={() => setOpen(false)} />
              <div className="mt-4">
                <InstallApp />
              </div>
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-3">
              {siteHref && (
                <a href={siteHref} target="_blank" rel="noopener" className="btn-secondary flex-1">
                  Ver site
                </a>
              )}
              <form action={logout} className="flex-1">
                <button className="btn-ghost w-full text-red-600">Sair</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Barra de atalhos fixa no rodapé do celular: as telas mais usadas a um toque, com o "Novo orçamento" no meio. */
export function BottomNav({ items, newHref }: { items: NavItem[]; newHref?: string }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));
  // No editor de orçamento a tela precisa de espaço (e tem os próprios botões de salvar).
  if (path.startsWith("/app/orcamentos/novo") || path.endsWith("/editar")) return null;
  const half = Math.ceil(items.length / 2);
  const cell = (i: NavItem) => (
    <Link
      key={i.href}
      href={i.href}
      aria-current={isActive(i.href) ? "page" : undefined}
      className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium ${isActive(i.href) ? "text-brand" : "text-slate-500"}`}
    >
      <Icon name={i.icon} className="h-5 w-5" />
      <span className="max-w-full truncate px-1">{i.label}</span>
      {!!i.badge && <span className="absolute right-[calc(50%-1.2rem)] top-1 min-w-4 rounded-full bg-amber-500 px-1 text-center text-[10px] font-bold leading-4 text-white">{i.badge > 9 ? "9+" : i.badge}</span>}
    </Link>
  );
  return (
    <nav aria-label="Atalhos" className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] lg:hidden">
      {items.slice(0, half).map(cell)}
      {newHref && (
        <div className="flex flex-1 items-center justify-center">
          <Link href={newHref} aria-label="Novo orçamento" title="Novo orçamento" className="-mt-5 grid h-12 w-12 place-items-center rounded-full bg-brand text-white shadow-lg shadow-slate-900/20 ring-4 ring-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        </div>
      )}
      {items.slice(half).map(cell)}
    </nav>
  );
}

/** Atalho de teclado: "/" ou Ctrl+K levam direto para a busca do topo. */
export function SearchShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const isK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
      if (!isK && (e.key !== "/" || typing)) return;
      const input = document.getElementById("busca-topo") as HTMLInputElement | null;
      if (!input || input.offsetParent === null) return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
