"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveKitAction, saveServiceAction } from "@/actions/catalog";
import { centsToInput, expandKit, formatMoney, formatNumber, parseDecimal, parseMoneyToCents, unitShort, UNIT_LABELS } from "@/lib/calc";

type ServiceData = {
  id?: string;
  name: string;
  description: string;
  unit: string;
  priceCents: number;
  features: string[];
  showOnSite: boolean;
  active: boolean;
  sortOrder: number;
  stages: { name: string; description: string; doneOnAccept: boolean }[];
};

export function ServiceForm({ initial, onDone }: { initial?: ServiceData; onDone?: () => void }) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    unit: initial?.unit ?? "m2",
    price: initial ? centsToInput(initial.priceCents) : "",
    features: (initial?.features ?? []).join("\n"),
    showOnSite: initial?.showOnSite ?? true,
    active: initial?.active ?? true,
    sortOrder: String(initial?.sortOrder ?? 0),
    stages: initial?.stages ?? [],
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function save() {
    setMsg(null);
    start(async () => {
      const r = await saveServiceAction({
        id: initial?.id,
        name: f.name,
        description: f.description,
        unit: f.unit,
        priceCents: parseMoneyToCents(f.price),
        features: f.features.split("\n").map((s) => s.trim()).filter(Boolean),
        showOnSite: f.showOnSite,
        active: f.active,
        sortOrder: Number(f.sortOrder) || 0,
        stages: f.stages.filter((s) => s.name.trim()),
      });
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: "Serviço salvo. O site e os novos orçamentos já usam este preço." });
      router.refresh();
      onDone?.();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-6">
        <label className="block sm:col-span-3">
          <span className="label">Nome do serviço *</span>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Forro de drywall" />
        </label>
        <label className="block sm:col-span-1">
          <span className="label">Cobrança por</span>
          <select className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>
            {["m2", "m", "un"].map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u].short}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Preço (R$ por {unitShort(f.unit)}) *</span>
          <input className="input" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="65,00" />
        </label>
        <label className="block sm:col-span-6">
          <span className="label">Descrição curta (aparece no site)</span>
          <input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={400} />
        </label>
        <label className="block sm:col-span-3">
          <span className="label">Destaques (um por linha, até 8)</span>
          <textarea className="input min-h-24" value={f.features} onChange={(e) => setF({ ...f, features: e.target.value })} />
        </label>
        <div className="space-y-3 sm:col-span-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={f.showOnSite} onChange={(e) => setF({ ...f, showOnSite: e.target.checked })} /> Mostrar no site
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Ativo (disponível para novos orçamentos)
          </label>
          <label className="block">
            <span className="label">Ordem de exibição</span>
            <input className="input w-24" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} />
          </label>
        </div>
      </div>

      <div>
        <div className="mb-1 text-sm font-semibold">Etapas padrão da obra</div>
        <p className="mb-2 text-xs text-slate-500">
          Quando o cliente aceitar a proposta, a obra é criada com estas etapas. Marque “Feita antes de fechar” nas etapas que acontecem antes do aceite (ex.: medição) — elas já nascem concluídas.
        </p>
        <ol className="space-y-2">
          {f.stages.map((s, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-6 pt-2 text-right text-xs text-slate-400">{i + 1}.</span>
              <input className="input" value={s.name} placeholder="Etapa" onChange={(e) => setF({ ...f, stages: f.stages.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <input className="input" value={s.description} placeholder="Descrição (opcional)" onChange={(e) => setF({ ...f, stages: f.stages.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
              <label className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-slate-600" title="A obra já começa com esta etapa concluída">
                <input type="checkbox" className="h-4 w-4" checked={s.doneOnAccept} onChange={(e) => setF({ ...f, stages: f.stages.map((x, j) => (j === i ? { ...x, doneOnAccept: e.target.checked } : x)) })} />
                Feita antes de fechar
              </label>
              <button type="button" className="px-2 text-slate-400 hover:text-red-600" onClick={() => setF({ ...f, stages: f.stages.filter((_, j) => j !== i) })} aria-label="Remover etapa">
                ✕
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => setF({ ...f, stages: [...f.stages, { name: "", description: "", doneOnAccept: false }] })}>
          + Etapa
        </button>
      </div>

      {msg && <p className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{msg.text}</p>}
      <button type="button" className="btn-primary" onClick={save} disabled={pending}>
        {pending ? "Salvando..." : "Salvar serviço"}
      </button>
    </div>
  );
}

type Material = { id: string; sku: string; name: string; baseUnit: string; packageSize: number; packageLabel: string; priceCents: number; active: boolean; category: string };
type KitData = { id?: string; name: string; description: string; serviceId: string | null; active: boolean; items: { materialId: string; consumptionPerUnit: number; wastePercent: number }[] };

export function KitForm({ initial, materials, services }: { initial?: KitData; materials: Material[]; services: { id: string; name: string; unit: string }[] }) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    serviceId: initial?.serviceId ?? "",
    active: initial?.active ?? true,
    items: (initial?.items ?? []).map((i) => ({ materialId: i.materialId, consumption: String(i.consumptionPerUnit).replace(".", ","), waste: String(i.wastePercent).replace(".", ",") })),
  });
  const [preview, setPreview] = useState("10");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const svc = services.find((s) => s.id === f.serviceId);
  const unit = svc ? unitShort(svc.unit) : "m²";

  const rules = useMemo(
    () =>
      f.items
        .map((i) => {
          const m = materials.find((x) => x.id === i.materialId);
          if (!m) return null;
          return { materialId: m.id, name: m.name, packageLabel: m.packageLabel, packageSize: m.packageSize, priceCents: m.priceCents, consumptionPerUnit: parseDecimal(i.consumption), wastePercent: parseDecimal(i.waste) };
        })
        .filter((x): x is NonNullable<typeof x> => !!x),
    [f.items, materials],
  );
  const previewQty = parseDecimal(preview);
  const previewItems = expandKit(previewQty, rules);
  const previewTotal = previewItems.reduce((s, i) => s + Math.round(i.quantity * i.unitPriceCents), 0);

  function save() {
    setMsg(null);
    start(async () => {
      const r = await saveKitAction({
        id: initial?.id,
        name: f.name,
        description: f.description,
        serviceId: f.serviceId || null,
        active: f.active,
        items: f.items.filter((i) => i.materialId).map((i) => ({ materialId: i.materialId, consumptionPerUnit: parseDecimal(i.consumption), wastePercent: parseDecimal(i.waste) })),
      });
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: "Kit salvo." });
      router.refresh();
      if (!initial?.id) router.push("/app/catalogo/kits");
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nome do kit *</span>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Parede simples 48 mm" />
        </label>
        <label className="block">
          <span className="label">Serviço</span>
          <select className="input" value={f.serviceId} onChange={(e) => setF({ ...f, serviceId: e.target.value })}>
            <option value="">Qualquer serviço</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Descrição</span>
          <input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="table-base">
          <thead>
            <tr>
              <th>Material</th>
              <th className="w-44">Consumo por {unit}</th>
              <th className="w-28">Perda %</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {f.items.map((it, i) => {
              const m = materials.find((x) => x.id === it.materialId);
              return (
                <tr key={i}>
                  <td>
                    <select className="input" value={it.materialId} onChange={(e) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, materialId: e.target.value } : x)) })} aria-label="Material">
                      <option value="">Escolha…</option>
                      {materials.map((mm) => (
                        <option key={mm.id} value={mm.id} disabled={!mm.active}>
                          {mm.sku} · {mm.name} ({mm.packageLabel})
                        </option>
                      ))}
                    </select>
                    {m && (
                      <div className="mt-1 text-xs text-slate-500">
                        1 {m.packageLabel.toLowerCase()} = {formatNumber(m.packageSize)} {unitShort(m.baseUnit)}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <input className="input" inputMode="decimal" value={it.consumption} onChange={(e) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, consumption: e.target.value } : x)) })} aria-label="Consumo" />
                      <span className="whitespace-nowrap text-xs text-slate-500">{m ? unitShort(m.baseUnit) : ""}</span>
                    </div>
                  </td>
                  <td>
                    <input className="input" inputMode="decimal" value={it.waste} onChange={(e) => setF({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, waste: e.target.value } : x)) })} aria-label="Perda" />
                  </td>
                  <td>
                    <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setF({ ...f, items: f.items.filter((_, j) => j !== i) })} aria-label="Remover">
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn-secondary btn-sm" onClick={() => setF({ ...f, items: [...f.items, { materialId: "", consumption: "1", waste: "10" }] })}>
        + Material
      </button>
      <p className="text-xs text-slate-500">
        Exemplo: parede com placa nas duas faces consome 2 m² de placa por m² de parede. Parafusos: cerca de 30 un por m². O sistema converte em embalagens e arredonda para cima.
      </p>

      <div className="rounded-lg bg-slate-50 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">Simular para</span>
          <input className="input w-24" inputMode="decimal" value={preview} onChange={(e) => setPreview(e.target.value)} aria-label="Quantidade para simulação" />
          <span>{unit}</span>
          <span className="ml-auto font-semibold">
            {formatMoney(previewTotal)}
            {previewQty > 0 && <span className="font-normal text-slate-500"> · {formatMoney(Math.round(previewTotal / previewQty))}/{unit}</span>}
          </span>
        </div>
        {previewItems.length > 0 && (
          <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
            {previewItems.map((p) => (
              <li key={p.materialId} className="flex justify-between gap-2 text-slate-600">
                <span className="truncate">{p.name}</span>
                <span className="whitespace-nowrap tabular-nums">
                  {p.quantity} × {p.unitLabel.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Kit ativo
      </label>
      {msg && <p className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-red-600"}>{msg.text}</p>}
      <button type="button" className="btn-primary" onClick={save} disabled={pending}>
        {pending ? "Salvando..." : "Salvar kit"}
      </button>
    </div>
  );
}
