"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { declineProposalAction, signProposalAction } from "@/actions/budgets";
import { MaskedInput } from "@/components/masked-input";

export function SignForm({ token, defaultName, total }: { token: string; defaultName: string; total: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [name, setName] = useState(defaultName);
  const [doc, setDoc] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"sign" | "decline">("sign");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    const c = canvas.current!;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const resize = () => {
      const w = c.clientWidth;
      c.width = w * ratio;
      c.height = 160 * ratio;
      const ctx = c.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#0f172a";
      setHasInk(false);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  function pos(e: React.PointerEvent) {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function down(e: React.PointerEvent) {
    e.preventDefault();
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = canvas.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    const ctx = canvas.current!.getContext("2d")!;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasInk(true);
  }
  function up() {
    drawing.current = false;
  }
  function clear() {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setHasInk(false);
  }

  function submit() {
    setError(null);
    if (name.trim().length < 3) return setError("Digite seu nome completo.");
    if (!hasInk) return setError("Faça sua assinatura no quadro.");
    if (!agree) return setError("Marque que leu e concorda com a proposta.");
    // reduz o tamanho da imagem antes de enviar
    const src = canvas.current!;
    const out = document.createElement("canvas");
    out.width = 600;
    out.height = Math.round((600 * src.height) / src.width);
    out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
    const signature = out.toDataURL("image/png");
    start(async () => {
      const r = await signProposalAction(token, { name, document: doc, signature, agree: true });
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  function decline() {
    setError(null);
    start(async () => {
      const r = await declineProposalAction(token, reason);
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  if (mode === "decline") {
    return (
      <div className="space-y-3">
        <label className="block">
          <span className="label">Pode nos contar o motivo? (opcional)</span>
          <textarea className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} placeholder="Ex.: valor acima do esperado, prazo..." />
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn-danger" onClick={decline} disabled={pending}>
            {pending ? "Enviando..." : "Confirmar recusa"}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setMode("sign")}>
            Voltar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Seu nome completo</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className="block">
          <span className="label">CPF ou CNPJ (opcional)</span>
          <MaskedInput mask="document" value={doc} onValue={setDoc} placeholder="000.000.000-00" />
        </label>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="label mb-0">Assine com o dedo ou o mouse</span>
          <button type="button" className="text-xs text-slate-500 hover:text-slate-800" onClick={clear}>
            Limpar
          </button>
        </div>
        <canvas
          ref={canvas}
          className="h-40 w-full touch-none rounded-lg border-2 border-dashed border-slate-300 bg-white"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          aria-label="Área para assinatura"
        />
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" className="mt-0.5 h-4 w-4" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>Li e concordo com esta proposta no valor total de {total}, incluindo as condições de pagamento e os termos.</span>
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary px-6 py-3 text-base" onClick={submit} disabled={pending}>
          {pending ? "Enviando..." : "Aprovar e assinar"}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setMode("decline")}>
          Não quero esta proposta
        </button>
      </div>
      <p className="text-xs text-slate-500">Registramos data, hora e endereço IP da assinatura para a segurança de ambas as partes.</p>
    </div>
  );
}
