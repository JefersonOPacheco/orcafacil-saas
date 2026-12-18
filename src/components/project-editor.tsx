"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProjectAction } from "@/actions/projects";
import { SITE_TYPES } from "@/lib/schedule";

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

type Stage = { id?: string; name: string; description: string; done: boolean };

export function ProjectEditor({
  id,
  initial,
  members,
}: {
  id: string;
  initial: {
    name: string;
    status: string;
    responsibleId: string | null;
    startDate: string | null;
    endDate: string | null;
    notes: string;
    stages: Stage[];
    cancelReason?: string | null;
    workDays: number[];
    workStart: string;
    workEnd: string;
    siteType: string;
    siteNotes: string;
  };
  members: { id: string; name: string }[];
}) {
  const [f, setF] = useState({ ...initial, cancelReason: "" });
  const cancelling = f.status === "CANCELLED" && initial.status !== "CANCELLED";
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const setStage = (i: number, patch: Partial<Stage>) => setF({ ...f, stages: f.stages.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => {
    const s = [...f.stages];
    const j = i + d;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    setF({ ...f, stages: s });
  };
  function save() {
    if (cancelling && f.cancelReason.trim().length < 10) {
      setMsg({ ok: false, text: "Escreva a justificativa do cancelamento (pelo menos 10 caracteres)." });
      return;
    }
    if (cancelling && !window.confirm("Cancelar esta obra?")) return;
    start(async () => {
      const r = await updateProjectAction(id, f);
      setMsg(r.ok ? { ok: true, text: "Obra atualizada." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label">Nome da obra</span>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">Situação</span>
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="IN_PROGRESS">Em andamento</option>
            <option value="PAUSED">Pausada</option>
            <option value="DONE">Concluída</option>
            <option value="CANCELLED">Cancelada</option>
          </select>
        </label>
        {cancelling && (
          <label className="block sm:col-span-2">
            <span className="label text-red-700">Justificativa do cancelamento *</span>
            <textarea
              className="input min-h-24 border-red-300"
              value={f.cancelReason}
              maxLength={1000}
              placeholder="Ex.: cliente desistiu da obra por mudança de endereço; combinado reembolso do sinal."
              onChange={(e) => setF({ ...f, cancelReason: e.target.value })}
            />
            <span className="mt-1 block text-xs text-slate-500">Fica registrado quem cancelou, quando e por quê.</span>
          </label>
        )}
        <label className="block">
          <span className="label">Responsável</span>
          <select className="input" value={f.responsibleId ?? ""} onChange={(e) => setF({ ...f, responsibleId: e.target.value || null })}>
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Início</span>
          <input type="date" className="input" value={f.startDate ?? ""} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">Previsão de término</span>
          <input type="date" className="input" value={f.endDate ?? ""} min={f.startDate ?? undefined} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
        </label>
        <div className="sm:col-span-2">
          <span className="label">Dias de trabalho</span>
          <div className="flex flex-wrap gap-2">
            {WEEK.map((d, i) => {
              const on = f.workDays.includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setF({ ...f, workDays: on ? f.workDays.filter((x) => x !== i) : [...f.workDays, i].sort() })}
                  className={`min-w-11 rounded-lg border px-2.5 py-1.5 text-sm font-medium ${on ? "border-brand bg-brand text-brand-contrast" : "border-slate-200 bg-white text-slate-600"}`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
        <label className="block">
          <span className="label">Horário: das</span>
          <input type="time" className="input" value={f.workStart} onChange={(e) => setF({ ...f, workStart: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">até</span>
          <input type="time" className="input" value={f.workEnd} onChange={(e) => setF({ ...f, workEnd: e.target.value })} />
        </label>
        <label className="block">
          <span className="label">Tipo de local</span>
          <select className="input" value={f.siteType} onChange={(e) => setF({ ...f, siteType: e.target.value })}>
            <option value="">—</option>
            {[...new Set([...SITE_TYPES, ...(f.siteType ? [f.siteType] : [])])].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Regras e acesso ao local</span>
          <textarea className="input min-h-16" maxLength={600} value={f.siteNotes} onChange={(e) => setF({ ...f, siteNotes: e.target.value })} />
        </label>
      </div>
      <div>
        <div className="mb-2 text-sm font-semibold">Etapas</div>
        <ul className="space-y-2">
          {f.stages.map((s, i) => (
            <li key={i} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2">
              <input type="checkbox" className="mt-2.5 h-4 w-4" checked={s.done} onChange={(e) => setStage(i, { done: e.target.checked })} aria-label="Concluída" />
              <div className="grid flex-1 gap-1">
                <input className="input py-1" value={s.name} onChange={(e) => setStage(i, { name: e.target.value })} aria-label="Nome da etapa" />
                <input className="input py-1 text-xs" value={s.description} placeholder="Descrição" onChange={(e) => setStage(i, { description: e.target.value })} aria-label="Descrição" />
              </div>
              <div className="flex flex-col">
                <button type="button" className="px-1 text-slate-400 hover:text-slate-700" onClick={() => move(i, -1)} aria-label="Subir">
                  ▲
                </button>
                <button type="button" className="px-1 text-slate-400 hover:text-slate-700" onClick={() => move(i, 1)} aria-label="Descer">
                  ▼
                </button>
              </div>
              <button type="button" className="px-1 pt-2 text-slate-400 hover:text-red-600" onClick={() => setF({ ...f, stages: f.stages.filter((_, j) => j !== i) })} aria-label="Remover etapa">
                ✕
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => setF({ ...f, stages: [...f.stages, { name: "Nova etapa", description: "", done: false }] })}>
          + Etapa
        </button>
      </div>
      <label className="block">
        <span className="label">Anotações</span>
        <textarea className="input min-h-20" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </label>
      {msg && <p className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{msg.text}</p>}
      <button type="button" className={cancelling ? "btn-danger" : "btn-primary"} onClick={save} disabled={pending}>
        {pending ? "Salvando..." : cancelling ? "Cancelar obra" : "Salvar obra"}
      </button>
    </div>
  );
}
