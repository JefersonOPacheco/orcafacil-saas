"use client";

import { useState } from "react";
import { AddressFields } from "./budget-editor";

type Addr = { zip?: string; street?: string; number?: string; complement?: string; district?: string; city?: string; state?: string };

/** Endereço da empresa dentro de um formulário comum (envia campos addr_*). */
export function CompanyAddressFields({ initial, prefix = "addr" }: { initial: Addr; prefix?: string }) {
  const [a, setA] = useState<Addr>(initial);
  return (
    <>
      {(["zip", "street", "number", "complement", "district", "city", "state"] as const).map((k) => (
        <input key={k} type="hidden" name={`${prefix}_${k}`} value={a[k] ?? ""} />
      ))}
      <AddressFields value={a} onChange={setA} />
    </>
  );
}

/** Saída do material: "mesmo endereço da empresa" ou um endereço próprio (depósito, loja parceira). */
export function MaterialOriginFields({ initial }: { initial: Addr & { sameAsCompany: boolean } }) {
  const [same, setSame] = useState(initial.sameAsCompany);
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="origin_same" checked={same} onChange={(e) => setSame(e.target.checked)} className="h-4 w-4" />
        Mesmo endereço da empresa
      </label>
      {same ? (
        <p className="text-xs text-slate-500">O frete é calculado a partir do endereço da empresa. Desmarque se o material sai de um depósito ou loja em outro lugar.</p>
      ) : (
        <CompanyAddressFields initial={initial} prefix="origin" />
      )}
    </div>
  );
}
