"use client";

import { useState } from "react";
import { AddressFields } from "./budget-editor";

type Addr = { zip?: string; street?: string; number?: string; complement?: string; district?: string; city?: string; state?: string };

/** Endereço da empresa dentro de um formulário comum (envia campos addr_*). */
export function CompanyAddressFields({ initial }: { initial: Addr }) {
  const [a, setA] = useState<Addr>(initial);
  return (
    <>
      {(["zip", "street", "number", "complement", "district", "city", "state"] as const).map((k) => (
        <input key={k} type="hidden" name={`addr_${k}`} value={a[k] ?? ""} />
      ))}
      <AddressFields value={a} onChange={setA} />
    </>
  );
}
