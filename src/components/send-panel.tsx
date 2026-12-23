"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { emailProposalAction } from "@/actions/budgets";
import { ActionForm, CopyField, SubmitButton } from "./forms";
import type { ActionResult } from "@/server/action";

type Act = (p: ActionResult<Record<string, unknown>> | null, fd: FormData) => Promise<ActionResult<Record<string, unknown>>>;

/** Gera o link de assinatura e mostra opções para mandar ao cliente. */
function EmailButton({ id, link, email }: { id: string; link: string; email: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <>
      <button
        type="button"
        className="btn-secondary btn-sm"
        disabled={pending || msg?.ok}
        onClick={() =>
          start(async () => {
            const r = await emailProposalAction(id, link);
            setMsg(r.ok ? { ok: true, text: `E-mail enviado para ${email}.` } : { ok: false, text: r.error });
          })
        }
      >
        {pending ? "Enviando..." : msg?.ok ? "E-mail enviado ✓" : "Enviar por e-mail"}
      </button>
      {msg && <p className={`w-full text-xs ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</p>}
    </>
  );
}

export function SendPanel({
  action,
  id,
  phone,
  email = "",
  emailOn = false,
  clientName,
  companyName,
  label,
  className = "btn-primary",
  confirmText,
  autoStart = false,
}: {
  action: Act;
  id: string;
  phone: string;
  email?: string;
  emailOn?: boolean;
  clientName: string;
  companyName: string;
  label: string;
  className?: string;
  confirmText?: string;
  /** Gera o link sozinho ao abrir a tela (vindo do "Salvar e enviar"). */
  autoStart?: boolean;
}) {
  const router = useRouter();
  return (
    <ActionForm
      action={action}
      confirmText={confirmText}
      // Não recarrega a página automaticamente: o link só existe aqui e sumiria.
      refresh={false}
      render={(state) => {
        if (!state?.ok || typeof state.link !== "string")
          return (
            <>
              {autoStart && !state && <AutoSubmit />}
              <SubmitButton className={className} pendingText="Gerando link...">
                {label}
              </SubmitButton>
            </>
          );
        const link = state.link;
        const digits = phone.replace(/\D/g, "");
        const wa = digits ? `https://wa.me/${digits.length <= 11 ? "55" + digits : digits}?text=${encodeURIComponent(`Olá, ${clientName.split(" ")[0]}! Segue a proposta da ${companyName}. Você pode ver os detalhes e aprovar por este link: ${link}`)}` : null;
        return (
          <div className="mt-4 space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <div className="text-sm font-semibold text-emerald-900">Link de assinatura gerado</div>
            <CopyField value={link} label="Copiar link" />
            <div className="flex flex-wrap gap-2">
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-[#25D366] text-white hover:bg-[#1ebe57]">
                  Enviar pelo WhatsApp
                </a>
              )}
              {emailOn && email && <EmailButton id={id} link={link} email={email} />}
              <a href={link} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                Ver como o cliente
              </a>
            </div>
            <p className="text-xs text-emerald-800">Por segurança o link aparece só agora. Se perder, gere um novo — o anterior deixa de funcionar.</p>
            <button type="button" className="btn-secondary btn-sm w-full" onClick={() => router.refresh()}>
              Pronto, já enviei
            </button>
          </div>
        );
      }}
    >
      <input type="hidden" name="id" value={id} />
    </ActionForm>
  );
}

/** Envia o formulário uma vez ao aparecer e rola a tela até ele (o link e o botão do WhatsApp aparecem ali). */
function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form || form.dataset.autoSent) return;
    form.dataset.autoSent = "1";
    form.requestSubmit();
    form.scrollIntoView({ block: "center" });
    // Tira o ?enviar=1 do endereço para não gerar outro link ao recarregar.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return <span ref={ref} hidden />;
}
