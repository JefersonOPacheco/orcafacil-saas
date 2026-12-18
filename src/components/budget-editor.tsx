"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { calculateBudget, centsToInput, expandKit, formatMoney, formatNumber, parseDecimal, parseMoneyToCents, unitShort, type KitRule } from "@/lib/calc";
import { saveBudgetAction } from "@/actions/budgets";
import { searchClientsAction } from "@/actions/clients";
import { cn } from "./ui";
import { formatPhone } from "@/lib/br";
import { MaskedInput } from "@/components/masked-input";

type Service = { id: string; name: string; unit: string; priceCents: number; active: boolean };
type Material = { id: string; sku: string; name: string; category: string; packageLabel: string; priceCents: number; active: boolean };
type Kit = { id: string; name: string; description: string; serviceId: string | null; rules: KitRule[] };
type Address = { zip?: string; street?: string; number?: string; complement?: string; district?: string; city?: string; state?: string };
type Item = { key: string; materialId: string | null; name: string; unitLabel: string; quantity: string; unitPrice: string; fromKit?: string };
type ClientRef = { id: string; name: string; phone: string; email: string; address?: Address };

export type EditorInitial = {
  id?: string;
  client?: ClientRef | null;
  serviceId?: string | null;
  quantity?: number;
  items?: { materialId: string | null; name: string; unitLabel: string; quantity: number; unitPriceCents: number }[];
  extraCents?: number;
  extraLabel?: string;
  discountPercent?: number;
  materialsMode?: "INCLUDED" | "CLIENT";
  materialsShowPrices?: boolean;
  validityDays?: number;
  notes?: string;
  address?: Address;
  assignedToId?: string | null;
  requestMessage?: string;
};

let seq = 0;
const key = () => `i${++seq}`;

export function BudgetEditor({
  services,
  materials,
  kits,
  initial,
  role,
  maxDiscount,
  members,
  defaultValidity,
}: {
  services: Service[];
  materials: Material[];
  kits: Kit[];
  initial: EditorInitial;
  role: "OWNER" | "MANAGER" | "COLLABORATOR";
  maxDiscount: number;
  members: { id: string; name: string }[];
  defaultValidity: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Cliente
  const [clientMode, setClientMode] = useState<"existing" | "new">(initial.client ? "existing" : "new");
  const [client, setClient] = useState<ClientRef | null>(initial.client ?? null);
  const [newClient, setNewClient] = useState({ name: "", phone: "", email: "", document: "" });
  const [address, setAddress] = useState<Address>(initial.address ?? {});

  // Serviço
  const [serviceId, setServiceId] = useState(initial.serviceId ?? "");
  const [quantity, setQuantity] = useState(initial.quantity ? String(initial.quantity).replace(".", ",") : "");
  const service = services.find((s) => s.id === serviceId);
  const qty = parseDecimal(quantity);

  // Itens
  const [items, setItems] = useState<Item[]>(
    (initial.items ?? []).map((i) => ({
      key: key(),
      materialId: i.materialId,
      name: i.name,
      unitLabel: i.unitLabel,
      quantity: String(i.quantity).replace(".", ","),
      unitPrice: centsToInput(i.unitPriceCents),
    })),
  );
  const [kitQty, setKitQty] = useState<number | null>(null);
  const [extra, setExtra] = useState(initial.extraCents ? centsToInput(initial.extraCents) : "");
  const [extraLabel, setExtraLabel] = useState(initial.extraLabel ?? "Custos adicionais");
  const [discount, setDiscount] = useState(initial.discountPercent ? String(initial.discountPercent).replace(".", ",") : "");
  const [validity, setValidity] = useState(String(initial.validityDays ?? defaultValidity));
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [assignedToId, setAssignedToId] = useState(initial.assignedToId ?? "");
  const [materialsMode, setMaterialsMode] = useState<"INCLUDED" | "CLIENT">(initial.materialsMode ?? "INCLUDED");
  const [showPrices, setShowPrices] = useState(initial.materialsShowPrices ?? true);
  const clientBuys = materialsMode === "CLIENT";

  const totals = useMemo(
    () =>
      calculateBudget({
        unitPriceCents: service?.priceCents ?? 0,
        quantity: qty,
        items: items.map((i) => ({ name: i.name, unitLabel: i.unitLabel, quantity: parseDecimal(i.quantity), unitPriceCents: parseMoneyToCents(i.unitPrice) })),
        extraCents: parseMoneyToCents(extra),
        discountPercent: parseDecimal(discount),
        materialsIncluded: materialsMode === "INCLUDED",
      }),
    [service, qty, items, extra, discount, materialsMode],
  );

  const serviceKits = kits.filter((k) => !k.serviceId || k.serviceId === serviceId);
  const kitItemsStale = kitQty !== null && qty > 0 && kitQty !== qty && items.some((i) => i.fromKit);

  function applyKit(kit: Kit) {
    if (!(qty > 0)) {
      setError("Informe a quantidade do serviço antes de aplicar um kit.");
      return;
    }
    setError(null);
    const expanded = expandKit(qty, kit.rules);
    setItems((prev) => {
      const next = prev.map((i) => ({ ...i }));
      for (const e of expanded) {
        const existing = next.find((i) => i.materialId === e.materialId);
        if (existing) {
          existing.quantity = String(parseDecimal(existing.quantity) + e.quantity).replace(".", ",");
        } else {
          next.push({ key: key(), materialId: e.materialId ?? null, name: e.name, unitLabel: e.unitLabel, quantity: String(e.quantity), unitPrice: centsToInput(e.unitPriceCents), fromKit: kit.id });
        }
      }
      return next;
    });
    setKitQty(qty);
  }

  function recalcKits() {
    const kitIds = [...new Set(items.map((i) => i.fromKit).filter(Boolean))] as string[];
    setItems((prev) => {
      const next = prev.filter((i) => !i.fromKit);
      for (const id of kitIds) {
        const kit = kits.find((k) => k.id === id);
        if (!kit) continue;
        for (const e of expandKit(qty, kit.rules)) {
          const ex = next.find((i) => i.materialId === e.materialId && i.fromKit);
          if (ex) ex.quantity = String(parseDecimal(ex.quantity) + e.quantity);
          else next.push({ key: key(), materialId: e.materialId ?? null, name: e.name, unitLabel: e.unitLabel, quantity: String(e.quantity), unitPrice: centsToInput(e.unitPriceCents), fromKit: id });
        }
      }
      return next;
    });
    setKitQty(qty);
  }

  const [addMat, setAddMat] = useState("");
  const [addMatQty, setAddMatQty] = useState("1");
  const [custom, setCustom] = useState({ name: "", unitLabel: "un", quantity: "1", unitPrice: "" });

  function addMaterial() {
    const m = materials.find((x) => x.id === addMat);
    if (!m) return;
    const q = parseDecimal(addMatQty) || 1;
    setItems((prev) => {
      const ex = prev.find((i) => i.materialId === m.id);
      if (ex) return prev.map((i) => (i === ex ? { ...i, quantity: String(parseDecimal(i.quantity) + q).replace(".", ",") } : i));
      return [...prev, { key: key(), materialId: m.id, name: m.name, unitLabel: m.packageLabel, quantity: String(q).replace(".", ","), unitPrice: centsToInput(m.priceCents) }];
    });
    setAddMat("");
    setAddMatQty("1");
  }

  function addCustom() {
    if (!custom.name.trim()) return;
    setItems((prev) => [...prev, { key: key(), materialId: null, ...custom }]);
    setCustom({ name: "", unitLabel: "un", quantity: "1", unitPrice: "" });
  }

  const discountTooHigh = role === "COLLABORATOR" && parseDecimal(discount) > maxDiscount;

  function save() {
    setError(null);
    if (clientMode === "existing" && !client) return setError("Escolha um cliente ou cadastre um novo.");
    if (clientMode === "new" && newClient.name.trim().length < 2) return setError("Informe o nome do cliente.");
    if (!serviceId) return setError("Escolha o serviço.");
    if (!(qty > 0)) return setError("Informe a quantidade (ex.: metragem).");
    if (discountTooHigh) return setError(`Desconto máximo para colaboradores: ${maxDiscount}%.`);
    const payload = {
      id: initial.id,
      clientId: clientMode === "existing" ? client?.id : undefined,
      newClient: clientMode === "new" ? newClient : undefined,
      serviceId,
      quantity: qty,
      items: items.map((i) => ({
        materialId: i.materialId,
        name: i.name,
        unitLabel: i.unitLabel,
        quantity: parseDecimal(i.quantity),
        unitPriceCents: parseMoneyToCents(i.unitPrice),
      })),
      extraCents: parseMoneyToCents(extra),
      extraLabel,
      discountPercent: parseDecimal(discount),
      materialsMode,
      materialsShowPrices: showPrices,
      validityDays: Number(validity) || defaultValidity,
      notes,
      address,
      assignedToId: role !== "COLLABORATOR" && assignedToId ? assignedToId : undefined,
    };
    start(async () => {
      const r = await saveBudgetAction(payload);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.push(`/app/orcamentos/${r.id}`);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {initial.requestMessage && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
            <div className="font-semibold">Mensagem do cliente pelo site</div>
            <p className="mt-1 whitespace-pre-line">{initial.requestMessage}</p>
          </div>
        )}

        <Section title="1. Cliente">
          <div className="mb-4 inline-flex rounded-lg border border-slate-200 p-0.5 text-sm">
            {(["existing", "new"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setClientMode(m)} className={cn("rounded-md px-3 py-1.5", clientMode === m ? "bg-slate-900 text-white" : "text-slate-600")}>
                {m === "existing" ? "Cliente cadastrado" : "Novo cliente"}
              </button>
            ))}
          </div>
          {clientMode === "existing" ? (
            <ClientPicker
              value={client}
              onChange={(c) => {
                setClient(c);
                if (c?.address && !address.street && !address.city) setAddress(c.address);
              }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nome completo *" value={newClient.name} onChange={(v) => setNewClient({ ...newClient, name: v })} />
              <label className="block">
                <span className="label">Telefone / WhatsApp</span>
                <MaskedInput mask="phone" value={newClient.phone} onValue={(v) => setNewClient({ ...newClient, phone: v })} />
              </label>
              <Input label="E-mail" value={newClient.email} onChange={(v) => setNewClient({ ...newClient, email: v })} type="email" />
              <label className="block">
                <span className="label">CPF / CNPJ</span>
                <MaskedInput mask="document" value={newClient.document} onValue={(v) => setNewClient({ ...newClient, document: v })} />
              </label>
            </div>
          )}
        </Section>

        <Section title="2. Endereço da obra">
          <AddressFields value={address} onChange={setAddress} />
        </Section>

        <Section title="3. Serviço">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="label">Serviço *</span>
              <select className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Escolha…</option>
                {services
                  .filter((s) => s.active || s.id === serviceId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {formatMoney(s.priceCents)}/{unitShort(s.unit)}
                    </option>
                  ))}
              </select>
            </label>
            <Input label={`Quantidade (${service ? unitShort(service.unit) : "m²"}) *`} value={quantity} onChange={setQuantity} inputMode="decimal" placeholder="Ex.: 42,5" />
          </div>
          {service && qty > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Serviço: {formatNumber(qty)} {unitShort(service.unit)} × {formatMoney(service.priceCents)} = <strong>{formatMoney(totals.serviceCents)}</strong>
            </p>
          )}
        </Section>

        <Section title="4. Materiais">
          <fieldset className="mb-5">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Quem compra o material?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["INCLUDED", "A empresa fornece", "O material entra no valor da proposta."],
                  ["CLIENT", "O cliente compra", "Só mão de obra no valor. A lista de materiais vai separada, para o cliente comprar."],
                ] as const
              ).map(([v, title, help]) => (
                <label key={v} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 text-sm", materialsMode === v ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-slate-200 hover:border-slate-300")}>
                  <input type="radio" name="materialsMode" className="mt-0.5 h-4 w-4" checked={materialsMode === v} onChange={() => setMaterialsMode(v)} />
                  <span>
                    <span className="block font-medium text-slate-900">{title}</span>
                    <span className="text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </div>
            {clientBuys && (
              <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Monte a lista normalmente (kits, catálogo ou itens avulsos). Ela aparece na proposta como <strong>“Lista de materiais para comprar”</strong>, fora do total, e o cliente pode copiar ou mandar para a loja pelo WhatsApp.
                <label className="mt-2 flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4" checked={showPrices} onChange={(e) => setShowPrices(e.target.checked)} />
                  Mostrar o preço estimado de cada material
                </label>
              </div>
            )}
          </fieldset>
          {serviceKits.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Kits prontos — calculam a quantidade pela metragem</div>
              <div className="flex flex-wrap gap-2">
                {serviceKits.map((k) => (
                  <button key={k.id} type="button" onClick={() => applyKit(k)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand/5" title={k.description}>
                    <span className="block font-medium">+ {k.name}</span>
                    <span className="text-xs text-slate-500">{k.rules.length} materiais</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {kitItemsStale && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              A quantidade mudou desde que o kit foi aplicado.
              <button type="button" className="btn-secondary btn-sm" onClick={recalcKits}>
                Recalcular para {formatNumber(qty)} {service ? unitShort(service.unit) : ""}
              </button>
            </div>
          )}

          {items.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="w-24">Qtd</th>
                    <th className="w-32">Preço un.</th>
                    <th className="w-28 text-right">Total</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={it.key}>
                      <td>
                        <div className="font-medium">{it.name}</div>
                        <div className="text-xs text-slate-500">
                          {it.unitLabel}
                          {it.materialId ? "" : " · item avulso"}
                        </div>
                      </td>
                      <td>
                        <input
                          className="input px-2 py-1"
                          inputMode="decimal"
                          value={it.quantity}
                          aria-label={`Quantidade de ${it.name}`}
                          onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))}
                        />
                      </td>
                      <td>
                        {it.materialId ? (
                          <span className="tabular-nums text-slate-600">{formatMoney(parseMoneyToCents(it.unitPrice))}</span>
                        ) : (
                          <input
                            className="input px-2 py-1"
                            inputMode="decimal"
                            value={it.unitPrice}
                            aria-label={`Preço de ${it.name}`}
                            onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))}
                          />
                        )}
                      </td>
                      <td className="text-right tabular-nums">{formatMoney(totals.items[idx]?.totalCents ?? 0)}</td>
                      <td>
                        <button type="button" className="text-slate-400 hover:text-red-600" aria-label={`Remover ${it.name}`} onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}>
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">Nenhum material. Aplique um kit, escolha do catálogo ou adicione um item avulso.</p>
          )}

          <div className="mt-4 grid gap-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Do catálogo</div>
              <div className="flex gap-2">
                <select className="input" value={addMat} onChange={(e) => setAddMat(e.target.value)} aria-label="Material do catálogo">
                  <option value="">Escolha um material…</option>
                  {Object.entries(groupBy(materials.filter((m) => m.active), (m) => m.category)).map(([cat, ms]) => (
                    <optgroup key={cat} label={cat}>
                      {ms.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.sku} · {m.name} ({m.packageLabel}) — {formatMoney(m.priceCents)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <input className="input w-20" inputMode="decimal" value={addMatQty} onChange={(e) => setAddMatQty(e.target.value)} aria-label="Quantidade" />
                <button type="button" className="btn-secondary" onClick={addMaterial} disabled={!addMat}>
                  Adicionar
                </button>
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Item avulso</div>
              <div className="grid grid-cols-6 gap-2">
                <input className="input col-span-6 sm:col-span-3" placeholder="Descrição" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
                <input className="input col-span-2 sm:col-span-1" placeholder="Qtd" inputMode="decimal" value={custom.quantity} onChange={(e) => setCustom({ ...custom, quantity: e.target.value })} />
                <input className="input col-span-2 sm:col-span-1" placeholder="R$" inputMode="decimal" value={custom.unitPrice} onChange={(e) => setCustom({ ...custom, unitPrice: e.target.value })} />
                <button type="button" className="btn-secondary col-span-2 sm:col-span-1" onClick={addCustom} disabled={!custom.name.trim()}>
                  +
                </button>
              </div>
            </div>
          </div>
        </Section>

        <Section title="5. Ajustes e observações">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Descrição do custo adicional" value={extraLabel} onChange={setExtraLabel} placeholder="Ex.: frete, caçamba" />
            <Input label="Valor adicional (R$)" value={extra} onChange={setExtra} inputMode="decimal" placeholder="0,00" />
            <Input
              label="Desconto (%)"
              value={discount}
              onChange={setDiscount}
              inputMode="decimal"
              placeholder="0"
              hint={role === "COLLABORATOR" ? `Máximo ${maxDiscount}%` : undefined}
              error={discountTooHigh ? `Máximo ${maxDiscount}%` : undefined}
            />
            <Input label="Validade da proposta (dias)" value={validity} onChange={setValidity} inputMode="numeric" />
            {role !== "COLLABORATOR" && members.length > 0 && (
              <label className="block sm:col-span-2">
                <span className="label">Responsável</span>
                <select className="input" value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}>
                  <option value="">Eu mesmo</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <label className="mt-4 block">
            <span className="label">Observações para o cliente</span>
            <textarea className="input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={3000} placeholder="Prazo de execução, o que está incluso, condições..." />
          </label>
        </Section>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-800">Resumo</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Serviço" value={formatMoney(totals.serviceCents)} />
            {clientBuys ? (
              <Row label={`Materiais (${items.length}) — cliente compra`} value="fora do total" className="text-slate-400" />
            ) : (
              <Row label={`Materiais (${items.length})`} value={formatMoney(totals.materialsCents)} />
            )}
            {totals.extraCents > 0 && <Row label={extraLabel || "Adicional"} value={formatMoney(totals.extraCents)} />}
            <Row label="Subtotal" value={formatMoney(totals.subtotalCents)} strong />
            {totals.discountCents > 0 && <Row label={`Desconto (${formatNumber(parseDecimal(discount))}%)`} value={`− ${formatMoney(totals.discountCents)}`} className="text-emerald-700" />}
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-medium text-slate-600">Total</span>
            <span className="text-2xl font-bold tabular-nums">{formatMoney(totals.totalCents)}</span>
          </div>
          {qty > 0 && totals.totalCents > 0 && service && (
            <p className="mt-1 text-right text-xs text-slate-500">
              {formatMoney(Math.round(totals.totalCents / qty))} por {unitShort(service.unit)}
            </p>
          )}
          {clientBuys && items.length > 0 && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Lista de compra do cliente: {items.length} {items.length === 1 ? "item" : "itens"}, cerca de <strong>{formatMoney(totals.materialsCents)}</strong> (não somado).
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="button" className="btn-primary mt-5 w-full py-2.5" onClick={save} disabled={pending}>
            {pending ? "Salvando..." : initial.id ? "Salvar alterações" : "Salvar orçamento"}
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            {role === "COLLABORATOR" ? "Depois de salvar, envie para o gestor aprovar." : "Depois de salvar, você pode enviar o link para o cliente assinar."}
          </p>
        </div>
      </aside>
    </div>
  );
}

function groupBy<T>(arr: T[], fn: (x: T) => string) {
  return arr.reduce<Record<string, T[]>>((acc, x) => {
    (acc[fn(x)] ??= []).push(x);
    return acc;
  }, {});
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-sm font-semibold text-slate-800">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt className={strong ? "font-medium text-slate-800" : "text-slate-500"}>{label}</dt>
      <dd className={cn("tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  hint,
  error,
  ...rest
}: { label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className={cn("input", error && "border-red-400")} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

function ClientPicker({ value, onChange }: { value: ClientRef | null; onChange: (c: ClientRef | null) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ClientRef[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        setResults((await searchClientsAction(q)) as ClientRef[]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer.current);
  }, [q]);

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <div className="font-medium">{value.name}</div>
          <div className="text-xs text-slate-500">{[formatPhone(value.phone), value.email].filter(Boolean).join(" · ") || "Sem contato"}</div>
        </div>
        <button type="button" className="btn-ghost btn-sm" onClick={() => onChange(null)}>
          Trocar
        </button>
      </div>
    );
  }
  return (
    <div>
      <input className="input" placeholder="Buscar por nome, telefone ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
      <ul className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {results.map((c) => (
          <li key={c.id}>
            <button type="button" className="w-full px-4 py-2.5 text-left hover:bg-slate-50" onClick={() => onChange(c)}>
              <span className="block text-sm font-medium">{c.name}</span>
              <span className="text-xs text-slate-500">{[formatPhone(c.phone), c.email].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
        {!results.length && <li className="px-4 py-3 text-sm text-slate-500">{loading ? "Buscando..." : "Nenhum cliente encontrado."}</li>}
      </ul>
    </div>
  );
}

export function AddressFields({ value, onChange }: { value: Address; onChange: (a: Address) => void }) {
  const [loading, setLoading] = useState(false);
  const set = (k: keyof Address) => (v: string) => onChange({ ...value, [k]: v });
  async function lookup() {
    const cep = (value.zip ?? "").replace(/\D/g, "");
    if (cep.length !== 8) return;
    setLoading(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (!d.erro) onChange({ ...value, street: d.logradouro || value.street, district: d.bairro || value.district, city: d.localidade || value.city, state: d.uf || value.state });
    } catch {
      /* sem internet ou CEP inválido: preenchimento manual */
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <label className="block sm:col-span-2">
        <span className="label">CEP</span>
        <div className="flex gap-2">
          <MaskedInput mask="cep" value={value.zip ?? ""} onValue={set("zip")} onBlur={lookup} />
          <button type="button" className="btn-secondary btn-sm" onClick={lookup} disabled={loading}>
            {loading ? "..." : "Buscar"}
          </button>
        </div>
      </label>
      <div className="sm:col-span-4">
        <Input label="Rua" value={value.street ?? ""} onChange={set("street")} />
      </div>
      <div className="sm:col-span-1">
        <Input label="Número" value={value.number ?? ""} onChange={set("number")} />
      </div>
      <div className="sm:col-span-2">
        <Input label="Complemento" value={value.complement ?? ""} onChange={set("complement")} />
      </div>
      <div className="sm:col-span-3">
        <Input label="Bairro" value={value.district ?? ""} onChange={set("district")} />
      </div>
      <div className="sm:col-span-4">
        <Input label="Cidade" value={value.city ?? ""} onChange={set("city")} />
      </div>
      <div className="sm:col-span-2">
        <Input label="UF" value={value.state ?? ""} onChange={(v) => set("state")(v.toUpperCase().slice(0, 2))} />
      </div>
    </div>
  );
}
