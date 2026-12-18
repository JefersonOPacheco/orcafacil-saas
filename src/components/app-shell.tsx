"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SidebarNav, type NavItem } from "./app-nav";
import { InstallApp } from "./install-app";
import { cn } from "./ui";

/** Menu da pessoa no topo (nome, e-mail e atalhos da conta). */
export function UserMenu({
  name,
  email,
  roleLabel,
  links,
  logout,
  accent = "#1d4ed8",
}: {
  name: string;
  email: string;
  roleLabel: string;
  links: { href: string; label: string; external?: boolean }[];
  logout: () => Promise<void>;
  accent?: string;
}) {
  const [open, setOpen] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-left hover:bg-slate-100"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-white shadow-sm" style={{ background: accent }}>
          {initials || "?"}
        </span>
        <span className="hidden min-w-0 max-w-[170px] leading-tight xl:block">
          <span className="block truncate text-[13px] font-semibold text-slate-900">{name}</span>
          <span className="block truncate text-[11px] text-slate-500">{email}</span>
        </span>
        <svg viewBox="0 0 24 24" className={cn("hidden h-4 w-4 text-slate-400 transition sm:block", open && "rotate-180")} fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="truncate text-sm font-semibold">{name}</div>
            <div className="truncate text-xs text-slate-500">{email}</div>
            <div className="mt-1 text-xs text-slate-500">{roleLabel}</div>
          </div>
          <div className="py-1">
            {links.map((l) =>
              l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noopener" role="menuitem" className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  {l.label} ↗
                </a>
              ) : (
                <Link key={l.href} href={l.href} role="menuitem" className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  {l.label}
                </Link>
              ),
            )}
          </div>
          <form action={logout} className="border-t border-slate-100 p-1">
            <button role="menuitem" className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50">
              Sair
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

const KEY = "of:menu-recolhido";

/** Menu lateral do computador, que pode ser recolhido para mostrar só os ícones. */
export function CollapsibleSidebar({ items, header }: { items: NavItem[]; header?: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(KEY) === "1");
    } catch {}
  }, []);
  function toggle() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  }
  return (
    <aside
      className={cn(
        "no-print sticky top-[4.25rem] hidden h-[calc(100vh-4.25rem)] shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] lg:flex",
        collapsed ? "w-[4.5rem]" : "w-64",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        className="absolute -right-3.5 top-5 z-10 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-900"
        aria-label={collapsed ? "Abrir o menu" : "Recolher o menu"}
        title={collapsed ? "Abrir o menu" : "Recolher o menu"}
      >
        <svg viewBox="0 0 24 24" className={cn("h-4 w-4 transition", !collapsed && "rotate-180")} fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
      {!collapsed && header}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <SidebarNav items={items} compact={collapsed} />
      </div>
      {!collapsed && (
        <div className="px-3 pb-3">
          <InstallApp />
        </div>
      )}
    </aside>
  );
}
