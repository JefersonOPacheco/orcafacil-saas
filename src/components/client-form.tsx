"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionForm, SubmitButton } from "./forms";
import { AddressFields } from "./budget-editor";
import { saveClientAction } from "@/actions/clients";
import { MaskedInput } from "@/components/masked-input";

type Client = { id?: string; name: string; email: string; phone: string; document: string; notes: string; address: Record<string, string | undefined> };

export function ClientForm({ client }: { client?: Client }) {
  const [address, setAddress] = useState(client?.address ?? {});
  const router = useRouter();
  return (
    <ActionForm
      action={async (prev, fd) => {
        const r = await saveClientAction(prev, fd);
        if (r.ok && !client?.id) router.push(`/app/clientes/${(r as { id: string }).id}`);
        return r;
      }}
      success="Cliente salvo."
      className="space-y-6"
    >
      {client?.id && <input type="hidden" name="id" value={client.id} />}
      {Object.entries(address).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v ?? ""} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nome *</span>
          <input name="name" required defaultValue={client?.name} className="input" />
        </label>
        <label className="block">
          <span className="label">Telefone / WhatsApp</span>
          <MaskedInput mask="phone" name="phone" defaultValue={client?.phone} />
        </label>
        <label className="block">
          <span className="label">E-mail</span>
          <input name="email" type="email" defaultValue={client?.email} className="input" />
        </label>
        <label className="block">
          <span className="label">CPF / CNPJ</span>
          <MaskedInput mask="document" name="document" defaultValue={client?.document} />
        </label>
      </div>
      <div>
        <div className="mb-3 text-sm font-semibold text-slate-800">Endereço</div>
        <AddressFields value={address} onChange={setAddress} />
      </div>
      <label className="block">
        <span className="label">Anotações internas</span>
        <textarea name="notes" defaultValue={client?.notes} className="input min-h-20" maxLength={2000} />
      </label>
      <SubmitButton>Salvar cliente</SubmitButton>
    </ActionForm>
  );
}
