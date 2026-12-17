"use client";

import { useState } from "react";

/** Menu do site público no celular (âncoras das seções). */
export function SiteMobileNav({ links }: { links: [string, string][] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="grid h-10 w-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
        </svg>
      </button>
      {open && (
        <nav className="absolute inset-x-0 top-full border-b border-slate-200 bg-white shadow-lg">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block border-t border-slate-100 px-5 py-3.5 font-medium text-slate-700 active:bg-slate-50">
              {label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
