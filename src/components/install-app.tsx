"use client";

import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registra o service worker e oferece "Instalar app" (Android/PC) ou mostra como fazer no iPhone. */
export function InstallApp({ className = "" }: { className?: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!prompt && !ios)) return null;

  return (
    <>
      <button
        type="button"
        className={`flex w-full items-center gap-3 rounded-lg border border-dashed border-brand/40 bg-brand/5 px-3 py-2.5 text-left text-sm font-medium text-brand hover:bg-brand/10 ${className}`}
        onClick={async () => {
          if (prompt) {
            await prompt.prompt();
            const r = await prompt.userChoice;
            if (r.outcome === "accepted") setInstalled(true);
            setPrompt(null);
          } else setHelp(true);
        }}
      >
        <span aria-hidden>📲</span>
        <span>
          Instalar app no {ios ? "iPhone" : "celular"}
          <span className="block text-xs font-normal text-slate-500">Abre direto da tela inicial</span>
        </span>
      </button>
      {help && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" onClick={() => setHelp(false)} role="dialog" aria-modal="true" aria-label="Como instalar">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold">Instalar no iPhone</h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-700">
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-brand-contrast">1</span>
                <span>
                  No Safari, toque em <strong>Compartilhar</strong> <span aria-hidden>(o quadrado com a seta para cima ⬆️)</span>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-brand-contrast">2</span>
                <span>
                  Role e escolha <strong>Adicionar à Tela de Início</strong>.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-brand-contrast">3</span>
                <span>
                  Toque em <strong>Adicionar</strong>. Pronto: o ícone aparece junto dos seus apps.
                </span>
              </li>
            </ol>
            <button type="button" className="btn-primary mt-6 w-full" onClick={() => setHelp(false)}>
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
