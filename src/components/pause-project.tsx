"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import { pauseProjectAction } from "@/actions/projects";

/** Botão de pausar (com motivo opcional) ou retomar a obra. */
export function PauseProject({ projectId, paused }: { projectId: string; paused: boolean }) {
  const [open, setOpen] = useState(false);
  if (paused) {
    return (
      <ActionForm action={pauseProjectAction} className="inline">
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="pause" value="0" />
        <SubmitButton className="btn-primary" pendingText="Retomando...">
          ▶ Retomar obra
        </SubmitButton>
      </ActionForm>
    );
  }
  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        ⏸ Pausar obra
      </button>
    );
  }
  return (
    <ActionForm action={pauseProjectAction} className="card w-full max-w-sm space-y-2 p-3 text-left sm:w-80">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="pause" value="1" />
      <label className="block">
        <span className="label">Motivo da pausa (só a equipe vê)</span>
        <textarea name="reason" className="input min-h-16" maxLength={500} placeholder="Ex.: aguardando o cliente liberar o acesso; falta de material." />
      </label>
      <div className="flex gap-2">
        <SubmitButton className="btn-primary btn-sm" pendingText="Pausando...">
          Pausar obra
        </SubmitButton>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
          Voltar
        </button>
      </div>
    </ActionForm>
  );
}
