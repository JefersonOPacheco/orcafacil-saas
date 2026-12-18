"use client";

import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registra o service worker e oferece "Instalar app" (Android/PC) ou mostra como fazer no iPhone. */
export function InstallApp({ className = "" }: { className?: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    const ua = navigator.userAgent;
    setIos(/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1));
    // Navegadores de dentro do WhatsApp/Instagram/Facebook não instalam apps.
    setInApp(/FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(ua));
    setMobile(/android|iphone|ipad|ipod|mobile/i.test(ua));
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

  if (installed) return null;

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
          Instalar app {mobile ? (ios ? "no iPhone" : "no celular") : "no computador"}
          <span className="block text-xs font-normal text-slate-500">Abre direto da tela inicial</span>
        </span>
      </button>
      {help && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" onClick={() => setHelp(false)} role="dialog" aria-modal="true" aria-label="Como instalar">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold">{inApp ? "Abra no navegador" : ios ? "Instalar no iPhone" : mobile ? "Instalar no celular" : "Instalar no computador"}</h2>
            <ol className="mt-4 space-y-3 text-sm text-slate-700">
              {(inApp
                ? [
                    <>Você abriu o sistema por dentro de outro app (WhatsApp, Instagram...).</>,
                    <>
                      Toque nos <strong>três pontinhos</strong> e escolha <strong>Abrir no navegador</strong> (Chrome ou Safari).
                    </>,
                    <>Lá, abra o menu do sistema e toque em Instalar app.</>,
                  ]
                : ios
                  ? [
                      <>
                        Toque em <strong>Compartilhar</strong> <span aria-hidden>(o quadrado com a seta para cima ⬆️)</span>. No Chrome do iPhone ele fica no canto superior.
                      </>,
                      <>
                        Role e escolha <strong>Adicionar à Tela de Início</strong>.
                      </>,
                      <>
                        Toque em <strong>Adicionar</strong>. Pronto: o ícone aparece junto dos seus apps.
                      </>,
                    ]
                  : mobile
                    ? [
                        <>
                          No Chrome, toque nos <strong>três pontinhos ⋮</strong> no canto superior direito.
                        </>,
                        <>
                          Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
                        </>,
                        <>
                          Confirme em <strong>Instalar</strong>. O ícone aparece junto dos seus apps.
                        </>,
                      ]
                    : [
                        <>
                          No Chrome ou Edge, clique no ícone de <strong>instalar</strong> no fim da barra de endereço (um monitor com uma seta).
                        </>,
                        <>
                          Ou abra o menu <strong>⋮</strong> e escolha <strong>Instalar OrçaFácil</strong> / <strong>Salvar e compartilhar → Instalar</strong>.
                        </>,
                        <>O sistema abre numa janela própria, como um programa.</>,
                      ]
              ).map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-brand-contrast">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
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
