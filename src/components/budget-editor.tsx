"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useUnsavedGuard } from "./unsaved-guard";
import { MeasureHelper } from "./measure-helper";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  calculateBudget,
  centsToInput,
  expandKit,
  formatMoney,
  formatNumber,
  freightFromKm,
  parseDecimal,
  parseMoneyToCents,
  unitShort,
  type KitRule,
} from "@/lib/calc";
import { checkPeriodAction, distanceAction } from "@/actions/planning";
import { SITE_TYPES } from "@/lib/schedule";
import { saveBudgetAction } from "@/actions/budgets";
import { searchClientsAction } from "@/actions/clients";
import { cn } from "./ui";
import { formatPhone } from "@/lib/br";
import { MaskedInput } from "@/components/masked-input";
import { STALE_PRICE_DAYS } from "@/lib/materials";

type Service = {
  id: string;
  name: string;
  unit: string;
  priceCents: number;
  active: boolean;
};
type Material = {
  id: string;
  sku: string;
  name: string;
  category: string;
  packageLabel: string;
  priceCents: number;
  active: boolean;
  stale?: boolean;
};
type Kit = {
  id: string;
  name: string;
  description: string;
  serviceId: string | null;
  rules: KitRule[];
};
type Address = {
  zip?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
};
/** fromKit = "<linha do serviço>:<kit>", para recalcular quando a metragem daquela linha muda. */
type Item = {
  key: string;
  materialId: string | null;
  name: string;
  unitLabel: string;
  quantity: string;
  unitPrice: string;
  fromKit?: string;
};
type SvcLine = { key: string; serviceId: string; quantity: string };
type ClientRef = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address?: Address;
};

export type EditorInitial = {
  id?: string;
  client?: ClientRef | null;
  services?: { serviceId: string; quantity?: number }[];
  items?: {
    materialId: string | null;
    name: string;
    unitLabel: string;
    quantity: number;
    unitPriceCents: number;
  }[];
  extraCents?: number;
  extraLabel?: string;
  discountPercent?: number;
  materialsMode?: "INCLUDED" | "CLIENT";
  materialsMarkupPercent?: number;
  freightCents?: number;
  freightKm?: number | null;
  freightOrigin?: { zip?: string; number?: string };
  startDate?: string | null;
  endDate?: string | null;
  workDays?: number[];
  workStart?: string;
  workEnd?: string;
  siteType?: string;
  siteNotes?: string;
  validityDays?: number;
  notes?: string;
  address?: Address;
  assignedToId?: string | null;
  requestMessage?: string;
};

export type Planning = {
  markupDefault: number;
  freightPerKm: number;
  freightRoundTrip: boolean;
  freightMin: number;
  companyAddress: Address & { zip: string; number: string };
  canSeeAgenda: boolean;
  isOwner: boolean;
  canPickClient: boolean;
};

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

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
  planning,
}: {
  services: Service[];
  materials: Material[];
  kits: Kit[];
  initial: EditorInitial;
  role: "OWNER" | "MANAGER" | "COLLABORATOR";
  maxDiscount: number;
  members: { id: string; name: string }[];
  defaultValidity: number;
  planning: Planning;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const guard = useUnsavedGuard();
  // Partes que quase nunca mudam ficam recolhidas (abertas só se o orçamento já usa algo diferente do padrão).
  const moreWork = !!(initial.siteNotes || (initial.workDays && initial.workDays.join() !== "1,2,3,4,5") || (initial.workStart && initial.workStart !== "08:00"));
  const moreAdjust = !!(initial.notes || initial.discountPercent || initial.extraCents);

  // Cliente
  const [clientMode, setClientMode] = useState<"existing" | "new">(
    initial.client ? "existing" : "new",
  );
  const [client, setClient] = useState<ClientRef | null>(
    initial.client ?? null,
  );
  const [newClient, setNewClient] = useState({
    name: "",
    phone: "",
    email: "",
    document: "",
  });
  const [address, setAddress] = useState<Address>(initial.address ?? {});

  // Serviços (um orçamento pode ter vários: parede + forro + sanca…)
  const [lines, setLines] = useState<SvcLine[]>(() => {
    const init = (initial.services ?? []).map((l) => ({
      key: key(),
      serviceId: l.serviceId,
      quantity: l.quantity ? String(l.quantity).replace(".", ",") : "",
    }));
    return init.length ? init : [{ key: key(), serviceId: "", quantity: "" }];
  });
  const lineInfo = lines.map((l) => ({
    ...l,
    service: services.find((s) => s.id === l.serviceId),
    qty: parseDecimal(l.quantity),
  }));
  const firstLine = lineInfo[0];
  const sameUnit = lineInfo.every(
    (l) => l.service && l.service.unit === firstLine.service?.unit,
  );
  const totalQty = sameUnit ? lineInfo.reduce((s, l) => s + l.qty, 0) : 0;
  const updateLine = (k: string, patch: Partial<SvcLine>) =>
    setLines((p) => p.map((l) => (l.key === k ? { ...l, ...patch } : l)));
  function removeLine(k: string) {
    setLines((p) => (p.length > 1 ? p.filter((l) => l.key !== k) : p));
    // Materiais que vieram do kit desse serviço saem junto.
    setItems((p) => p.filter((i) => !i.fromKit?.startsWith(`${k}:`)));
  }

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
  /** Metragem de cada linha quando o kit foi aplicado (para avisar se mudou). */
  const [kitQty, setKitQty] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState(
    initial.extraCents ? centsToInput(initial.extraCents) : "",
  );
  const [extraLabel, setExtraLabel] = useState(
    initial.extraLabel ?? "Custos adicionais",
  );
  const [discount, setDiscount] = useState(
    initial.discountPercent
      ? String(initial.discountPercent).replace(".", ",")
      : "",
  );
  const [validity, setValidity] = useState(
    String(initial.validityDays ?? defaultValidity),
  );
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [assignedToId, setAssignedToId] = useState(initial.assignedToId ?? "");
  const [materialsMode, setMaterialsMode] = useState<"INCLUDED" | "CLIENT">(
    initial.materialsMode ?? "INCLUDED",
  );
  const clientBuys = materialsMode === "CLIENT";
  // Custo, margem e lucro ficam escondidos: dá para montar a proposta com o cliente olhando.
  const [showProfit, setShowProfit] = useState(false);
  const [markup, setMarkup] = useState(
    String(
      initial.materialsMarkupPercent ??
        (initial.id ? 0 : planning.markupDefault),
    ).replace(".", ","),
  );
  const markupPct = clientBuys ? 0 : parseDecimal(markup);
  const [freightKm, setFreightKm] = useState(
    initial.freightKm != null
      ? String(initial.freightKm).replace(".", ",")
      : "",
  );
  const [freight, setFreight] = useState(
    initial.freightCents ? centsToInput(initial.freightCents) : "",
  );
  const ca = planning.companyAddress;
  const [origin, setOrigin] = useState<{ zip: string; number: string }>({
    zip: initial.freightOrigin?.zip || ca.zip || "",
    number: initial.freightOrigin?.number || ca.number || "",
  });
  const [editOrigin, setEditOrigin] = useState(!ca.zip);
  const [distMsg, setDistMsg] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [distPending, setDistPending] = useState(false);

  // Prazo e local
  const [startDate, setStartDate] = useState(initial.startDate ?? "");
  const [endDate, setEndDate] = useState(initial.endDate ?? "");
  const [workDays, setWorkDays] = useState<number[]>(
    initial.workDays ?? [1, 2, 3, 4, 5],
  );
  const [workStart, setWorkStart] = useState(initial.workStart ?? "08:00");
  const [workEnd, setWorkEnd] = useState(initial.workEnd ?? "17:00");
  const [siteType, setSiteType] = useState(initial.siteType ?? "");
  const [siteNotes, setSiteNotes] = useState(initial.siteNotes ?? "");
  const [period, setPeriod] =
    useState<Awaited<ReturnType<typeof checkPeriodAction>>>(null);
  useEffect(() => {
    if (!startDate || !endDate || endDate < startDate) {
      setPeriod(null);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      const r = await checkPeriodAction({
        startDate,
        endDate,
        workDays,
        budgetId: initial.id,
      }).catch(() => null);
      if (alive) setPeriod(r);
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [startDate, endDate, workDays, initial.id]);

  function kmChanged(v: string) {
    setFreightKm(v);
    const cents = freightFromKm(
      parseDecimal(v),
      planning.freightPerKm,
      planning.freightRoundTrip,
      planning.freightMin,
    );
    if (cents > 0) setFreight(centsToInput(cents));
  }

  async function calcDistance() {
    setDistMsg(null);
    if ((origin.zip ?? "").replace(/\D/g, "").length !== 8)
      return setDistMsg({
        ok: false,
        text: "Informe o CEP de saída do material.",
      });
    if ((address.zip ?? "").replace(/\D/g, "").length !== 8 && !address.city)
      return setDistMsg({
        ok: false,
        text: "Preencha o CEP e o número da obra (seção 2).",
      });
    setDistPending(true);
    try {
      const sameOrigin = origin.zip === ca.zip && origin.number === ca.number;
      const r = await distanceAction({
        from: sameOrigin
          ? {
              zip: ca.zip,
              number: ca.number,
              street: ca.street,
              city: ca.city,
              state: ca.state,
            }
          : origin,
        to: {
          zip: address.zip,
          number: address.number,
          street: address.street,
          city: address.city,
          state: address.state,
        },
      });
      if (!r.ok) return setDistMsg({ ok: false, text: r.error });
      kmChanged(String(r.km).replace(".", ","));
      const byKm = freightFromKm(
        r.km,
        planning.freightPerKm,
        planning.freightRoundTrip,
      );
      const minApplied =
        planning.freightMin > 0 && byKm < Math.round(planning.freightMin * 100);
      setDistMsg({
        ok: true,
        text: `${formatNumber(r.km)} km de ida, de carro (${r.from} → ${r.to})${r.note ? `; ${r.note}` : ""}.${minApplied ? " Frete mínimo aplicado." : ""}`,
      });
    } catch {
      setDistMsg({
        ok: false,
        text: "Não foi possível calcular agora. Digite os km.",
      });
    } finally {
      setDistPending(false);
    }
  }

  const totals = useMemo(
    () =>
      calculateBudget({
        services: lineInfo.map((l) => ({
          unitPriceCents: l.service?.priceCents ?? 0,
          quantity: l.qty,
        })),
        items: items.map((i) => ({
          name: i.name,
          unitLabel: i.unitLabel,
          quantity: parseDecimal(i.quantity),
          unitPriceCents: parseMoneyToCents(i.unitPrice),
        })),
        extraCents: parseMoneyToCents(extra),
        discountPercent: parseDecimal(discount),
        materialsIncluded: materialsMode === "INCLUDED",
        materialsMarkupPercent: parseDecimal(markup),
        freightCents: parseMoneyToCents(freight),
      }),
    [lines, services, items, extra, discount, materialsMode, markup, freight],
  );

  /** "Forro de drywall — liso" aparece só como "liso" embaixo do serviço Forro de drywall. */
  const kitLabel = (kitName: string, serviceName?: string) => {
    if (!serviceName) return kitName;
    if (kitName === serviceName) return "Kit padrão";
    const prefix = `${serviceName} — `;
    return kitName.startsWith(prefix)
      ? kitName.slice(prefix.length).replace(/^./, (c) => c.toUpperCase())
      : kitName;
  };
  const kitsFor = (serviceId: string) =>
    kits.filter((k) => !k.serviceId || k.serviceId === serviceId);
  const staleLines = lineInfo.filter(
    (l) =>
      kitQty[l.key] !== undefined &&
      l.qty > 0 &&
      kitQty[l.key] !== l.qty &&
      items.some((i) => i.fromKit?.startsWith(`${l.key}:`)),
  );

  /** Soma os materiais de um kit na lista (o mesmo material de outro serviço é somado na mesma linha). */
  function mergeKit(list: Item[], lineKey: string, kit: Kit, q: number) {
    for (const e of expandKit(q, kit.rules)) {
      const existing = list.find((i) => i.materialId === e.materialId);
      if (existing) {
        existing.quantity = String(
          parseDecimal(existing.quantity) + e.quantity,
        ).replace(".", ",");
      } else {
        list.push({
          key: key(),
          materialId: e.materialId ?? null,
          name: e.name,
          unitLabel: e.unitLabel,
          quantity: String(e.quantity),
          unitPrice: centsToInput(e.unitPriceCents),
          fromKit: `${lineKey}:${kit.id}`,
        });
      }
    }
  }

  function applyKit(lineKey: string, kit: Kit) {
    const line = lineInfo.find((l) => l.key === lineKey);
    if (!line || !(line.qty > 0)) {
      setError("Informe a quantidade do serviço antes de aplicar um kit.");
      return;
    }
    setError(null);
    if (autoLines[lineKey]) {
      // Trocar o kit padrão por outro: tira o automático e aplica o escolhido.
      noAuto.current.add(lineKey);
      setAutoLines((p) => {
        const n = { ...p };
        delete n[lineKey];
        return n;
      });
    }
    setItems((prev) => {
      const next = (autoLines[lineKey] ? prev.filter((i) => !i.fromKit?.startsWith(`${lineKey}:`)) : prev).map((i) => ({ ...i }));
      mergeKit(next, lineKey, kit, line.qty);
      return next;
    });
    setKitQty((p) => ({ ...p, [lineKey]: line.qty }));
  }

  /** Refaz todos os materiais de kits com a metragem atual de cada serviço (itens do catálogo e avulsos ficam). */
  function recalcKits() {
    const applied = [
      ...new Set(items.map((i) => i.fromKit).filter(Boolean)),
    ] as string[];
    setItems((prev) => {
      const next = prev.filter((i) => !i.fromKit).map((i) => ({ ...i }));
      for (const tag of applied) {
        const [lineKey, kitId] = tag.split(":");
        const kit = kits.find((k) => k.id === kitId);
        const line = lineInfo.find((l) => l.key === lineKey);
        if (kit && line && line.qty > 0) mergeKit(next, lineKey, kit, line.qty);
      }
      return next;
    });
    setKitQty(Object.fromEntries(lineInfo.map((l) => [l.key, l.qty])));
  }

  // Kit padrão automático: ao escolher o serviço e a quantidade, o primeiro kit do serviço entra sozinho
  // e acompanha a metragem enquanto ninguém mexer nos materiais dele. Orçamentos antigos não são tocados.
  const [autoLines, setAutoLines] = useState<Record<string, string>>({});
  const noAuto = useRef<Set<string>>(new Set((initial.items ?? []).length ? lines.map((l) => l.key) : []));
  /** Kit padrão do serviço: o que tem "padrão", "simples" ou "liso" no nome; senão o mais enxuto. */
  const defaultKit = (serviceId: string) => {
    const own = kits.filter((k) => k.serviceId === serviceId);
    return own.find((k) => /padr[aã]o/i.test(k.name)) ?? own.find((k) => /simples|liso|básico|basico/i.test(k.name)) ?? [...own].sort((a, b) => a.rules.length - b.rules.length)[0];
  };
  const autoSig = lineInfo.map((l) => `${l.key}|${l.serviceId}|${l.qty}`).join(";");
  useEffect(() => {
    const rebuild: { lineKey: string; kit: Kit | null; qty: number }[] = [];
    for (const l of lineInfo) {
      if (noAuto.current.has(l.key)) continue;
      const auto = autoLines[l.key];
      const kit = l.serviceId ? defaultKit(l.serviceId) : undefined;
      const hasKitItems = items.some((i) => i.fromKit?.startsWith(`${l.key}:`));
      if (auto) {
        const autoKit = kits.find((k) => k.id === auto);
        if (!kit || !(l.qty > 0)) rebuild.push({ lineKey: l.key, kit: null, qty: 0 });
        else if (autoKit?.serviceId !== l.serviceId || kitQty[l.key] !== l.qty) rebuild.push({ lineKey: l.key, kit, qty: l.qty });
      } else if (kit && l.qty > 0 && !hasKitItems) rebuild.push({ lineKey: l.key, kit, qty: l.qty });
    }
    if (!rebuild.length) return;
    setItems((prev) => {
      let next = prev.map((i) => ({ ...i }));
      for (const r of rebuild) {
        // Tira o que esse kit tinha somado (inclusive em linhas compartilhadas com outro serviço) e soma de novo.
        const old = autoLines[r.lineKey] ? kits.find((k) => k.id === autoLines[r.lineKey]) : undefined;
        const oldQty = kitQty[r.lineKey];
        if (old && oldQty > 0) {
          for (const e of expandKit(oldQty, old.rules)) {
            const it = next.find((i) => i.materialId === e.materialId && !i.fromKit?.startsWith(`${r.lineKey}:`));
            if (it) it.quantity = String(Math.max(0, parseDecimal(it.quantity) - e.quantity)).replace(".", ",");
          }
        }
        next = next.filter((i) => !i.fromKit?.startsWith(`${r.lineKey}:`));
        if (r.kit) mergeKit(next, r.lineKey, r.kit, r.qty);
      }
      return next;
    });
    setKitQty((p) => ({ ...p, ...Object.fromEntries(rebuild.map((r) => [r.lineKey, r.qty])) }));
    setAutoLines((p) => {
      const n = { ...p };
      for (const r of rebuild) {
        if (r.kit) n[r.lineKey] = r.kit.id;
        else delete n[r.lineKey];
      }
      return n;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSig]);
  /** A pessoa mexeu nos materiais: a partir daí o kit dessa linha não muda mais sozinho. */
  function stopAuto(fromKit?: string) {
    const lineKey = fromKit?.split(":")[0];
    if (!lineKey || !autoLines[lineKey]) return;
    noAuto.current.add(lineKey);
    setAutoLines((p) => {
      const n = { ...p };
      delete n[lineKey];
      return n;
    });
  }

  // Lista de materiais começa recolhida (o kit já monta tudo); abre com um toque para conferir ou editar.
  const [showItems, setShowItems] = useState(false);
  const [addMat, setAddMat] = useState("");
  const [addMatQty, setAddMatQty] = useState("1");
  const [custom, setCustom] = useState({
    name: "",
    unitLabel: "un",
    quantity: "1",
    unitPrice: "",
  });

  function addMaterial() {
    const m = materials.find((x) => x.id === addMat);
    if (!m) return;
    const q = parseDecimal(addMatQty) || 1;
    setItems((prev) => {
      const ex = prev.find((i) => i.materialId === m.id);
      if (ex)
        return prev.map((i) =>
          i === ex
            ? {
                ...i,
                quantity: String(parseDecimal(i.quantity) + q).replace(
                  ".",
                  ",",
                ),
              }
            : i,
        );
      return [
        ...prev,
        {
          key: key(),
          materialId: m.id,
          name: m.name,
          unitLabel: m.packageLabel,
          quantity: String(q).replace(".", ","),
          unitPrice: centsToInput(m.priceCents),
        },
      ];
    });
    setAddMat("");
    setAddMatQty("1");
  }

  function addCustom() {
    if (!custom.name.trim()) return;
    setItems((prev) => [...prev, { key: key(), materialId: null, ...custom }]);
    setCustom({ name: "", unitLabel: "un", quantity: "1", unitPrice: "" });
  }

  const staleItems = items.filter(
    (i) => i.materialId && materials.find((m) => m.id === i.materialId)?.stale,
  );

  const discountTooHigh =
    role === "COLLABORATOR" && parseDecimal(discount) > maxDiscount;

  function save(sendAfter = false) {
    setError(null);
    if (sendAfter && (!startDate || !endDate))
      return setError("Para enviar ao cliente, preencha o início e o término previstos (5. Prazo).");
    if (clientMode === "existing" && !client)
      return setError("Escolha um cliente ou cadastre um novo.");
    if (clientMode === "new" && newClient.name.trim().length < 2)
      return setError("Informe o nome do cliente.");
    if (lineInfo.some((l) => !l.serviceId))
      return setError(
        lines.length > 1
          ? "Escolha o serviço de cada linha (ou remova a linha vazia)."
          : "Escolha o serviço.",
      );
    if (lineInfo.some((l) => !(l.qty > 0)))
      return setError("Informe a quantidade de cada serviço (ex.: metragem).");
    if (discountTooHigh)
      return setError(`Desconto máximo para colaboradores: ${maxDiscount}%.`);
    if (startDate && endDate && endDate < startDate)
      return setError("O término previsto não pode ser antes do início.");
    if (!workDays.length)
      return setError("Escolha ao menos um dia de trabalho.");
    const payload = {
      id: initial.id,
      clientId: clientMode === "existing" ? client?.id : undefined,
      newClient: clientMode === "new" ? newClient : undefined,
      services: lineInfo.map((l) => ({
        serviceId: l.serviceId,
        quantity: l.qty,
      })),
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
      materialsMarkupPercent: parseDecimal(markup),
      freightCents: clientBuys ? 0 : parseMoneyToCents(freight),
      freightKm:
        clientBuys || !freightKm.trim() ? null : parseDecimal(freightKm),
      freightOrigin: origin,
      startDate: startDate || null,
      endDate: endDate || null,
      workDays,
      workStart,
      workEnd,
      siteType,
      siteNotes,
      validityDays: Number(validity) || defaultValidity,
      notes,
      address,
      assignedToId:
        role !== "COLLABORATOR" && assignedToId ? assignedToId : undefined,
    };
    start(async () => {
      const r = await saveBudgetAction(payload);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      guard.clear();
      router.push(`/app/orcamentos/${r.id}${sendAfter ? "?enviar=1" : ""}`);
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" onInput={guard.mark}>
      <div className="min-w-0 space-y-6 lg:col-span-2">
        {initial.requestMessage && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
            <div className="font-semibold">Mensagem do cliente pelo site</div>
            <p className="mt-1 whitespace-pre-line">{initial.requestMessage}</p>
          </div>
        )}

        <Section title="1. Cliente">
          {planning.canPickClient && (
            <div className="mb-4 inline-flex rounded-lg border border-slate-200 p-0.5 text-sm">
              {(["existing", "new"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setClientMode(m)}
                  className={cn(
                    "rounded-md px-3 py-1.5",
                    clientMode === m
                      ? "bg-slate-900 text-white"
                      : "text-slate-600",
                  )}
                >
                  {m === "existing" ? "Cliente cadastrado" : "Novo cliente"}
                </button>
              ))}
            </div>
          )}
          {clientMode === "existing" && !planning.canPickClient && client ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium">
              {client.name}
            </div>
          ) : clientMode === "existing" ? (
            <ClientPicker
              value={client}
              onChange={(c) => {
                setClient(c);
                if (c?.address && !address.street && !address.city)
                  setAddress(c.address);
              }}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nome completo *"
                value={newClient.name}
                onChange={(v) => setNewClient({ ...newClient, name: v })}
              />
              <label className="block">
                <span className="label">Telefone / WhatsApp</span>
                <MaskedInput
                  mask="phone"
                  value={newClient.phone}
                  onValue={(v) => setNewClient({ ...newClient, phone: v })}
                />
              </label>
              <Input
                label="E-mail"
                value={newClient.email}
                onChange={(v) => setNewClient({ ...newClient, email: v })}
                type="email"
              />
              <label className="block">
                <span className="label">CPF / CNPJ</span>
                <MaskedInput
                  mask="document"
                  value={newClient.document}
                  onValue={(v) => setNewClient({ ...newClient, document: v })}
                />
              </label>
            </div>
          )}
        </Section>

        <Section title="2. Endereço da obra">
          <AddressFields value={address} onChange={setAddress} />
        </Section>

        <Section title={lines.length > 1 ? "3. Serviços" : "3. Serviço"}>
          <div className="space-y-3">
            {lineInfo.map((l, idx) => (
              <div
                key={l.key}
                className={cn(
                  "grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_auto] sm:items-end",
                  lines.length > 1 && "rounded-lg border border-slate-200 p-3",
                )}
              >
                <label className="block">
                  <span className="label">
                    {lines.length > 1 ? `Serviço ${idx + 1} *` : "Serviço *"}
                  </span>
                  <select
                    className="input"
                    value={l.serviceId}
                    onChange={(e) =>
                      updateLine(l.key, { serviceId: e.target.value })
                    }
                  >
                    <option value="">Escolha…</option>
                    {services
                      .filter((s) => s.active || s.id === l.serviceId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {formatMoney(s.priceCents)}/
                          {unitShort(s.unit)}
                        </option>
                      ))}
                  </select>
                </label>
                <Input
                  label={`Quantidade (${l.service ? unitShort(l.service.unit) : "m²"}) *`}
                  value={l.quantity}
                  onChange={(v) => updateLine(l.key, { quantity: v })}
                  inputMode="decimal"
                  placeholder="Ex.: 42,5"
                />
                {lines.length > 1 ? (
                  <button
                    type="button"
                    className="btn-ghost btn-sm text-slate-500 hover:text-red-600"
                    onClick={() => removeLine(l.key)}
                    aria-label={`Remover serviço ${idx + 1}`}
                  >
                    Remover
                  </button>
                ) : (
                  <span className="hidden sm:block" />
                )}
                {l.service && (
                  <MeasureHelper
                    key={`${l.key}-${l.service.unit}`}
                    unit={l.service.unit}
                    onApply={(v) => {
                      guard.mark();
                      updateLine(l.key, { quantity: v });
                    }}
                  />
                )}
                {l.service && l.qty > 0 && (
                  <p className="text-sm text-slate-600 sm:col-span-3">
                    {formatNumber(l.qty)} {unitShort(l.service.unit)} ×{" "}
                    {formatMoney(l.service.priceCents)} ={" "}
                    <strong>
                      {formatMoney(totals.services[idx]?.totalCents ?? 0)}
                    </strong>
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() =>
                setLines((p) => [
                  ...p,
                  { key: key(), serviceId: "", quantity: "" },
                ])
              }
              disabled={lines.length >= 20}
            >
              + Adicionar outro serviço
            </button>
            {lines.length > 1 && totals.serviceCents > 0 && (
              <span className="text-sm text-slate-600">
                Total dos serviços:{" "}
                <strong>{formatMoney(totals.serviceCents)}</strong>
              </span>
            )}
          </div>
        </Section>

        <Section title="4. Materiais">
          <fieldset className="mb-5">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Quem compra o material?
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  [
                    "INCLUDED",
                    "A empresa fornece",
                    "O material entra no valor da proposta.",
                  ],
                  [
                    "CLIENT",
                    "O cliente compra",
                    "Só mão de obra no valor. A lista de materiais vai separada, para o cliente comprar.",
                  ],
                ] as const
              ).map(([v, title, help]) => (
                <label
                  key={v}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border p-3 text-sm",
                    materialsMode === v
                      ? "border-brand bg-brand/5 ring-1 ring-brand"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <input
                    type="radio"
                    name="materialsMode"
                    className="mt-0.5 h-4 w-4"
                    checked={materialsMode === v}
                    onChange={() => setMaterialsMode(v)}
                  />
                  <span>
                    <span className="block font-medium text-slate-900">
                      {title}
                    </span>
                    <span className="text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </div>
            {clientBuys && (
              <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Monte a lista normalmente (kits, catálogo ou itens avulsos). Ela
                aparece na proposta como{" "}
                <strong>“Lista de materiais para comprar”</strong>, só com o
                material e a quantidade (sem preços), e o cliente pode copiar ou
                mandar para a loja pelo WhatsApp.
              </div>
            )}
          </fieldset>
          {lineInfo.some(
            (l) => l.serviceId && kitsFor(l.serviceId).length > 0,
          ) && (
            <div className="mb-4 space-y-3">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Kits prontos — calculam a quantidade pela metragem
              </div>
              {lineInfo
                .filter((l) => l.serviceId && kitsFor(l.serviceId).length > 0)
                .map((l) => (
                  <div key={l.key}>
                    {
                      <div className="mb-1 text-xs text-slate-500">
                        Para{" "}
                        <strong className="text-slate-700">
                          {l.service?.name}
                        </strong>
                        {l.qty > 0 && l.service
                          ? ` (${formatNumber(l.qty)} ${unitShort(l.service.unit)})`
                          : ""}
                      </div>
                    }
                    {autoLines[l.key] && (
                      <p className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        ✓ Kit padrão aplicado sozinho. Os materiais acompanham a quantidade do serviço. Para usar outro kit, toque nele.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {kitsFor(l.serviceId).map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => autoLines[l.key] !== k.id && applyKit(l.key, k)}
                          aria-pressed={autoLines[l.key] === k.id}
                          className={cn(
                            "rounded-lg border px-3 py-2 text-left text-sm",
                            autoLines[l.key] === k.id
                              ? "border-emerald-400 bg-emerald-50 ring-1 ring-emerald-400"
                              : "border-slate-200 bg-white hover:border-brand hover:bg-brand/5",
                          )}
                          title={k.description}
                        >
                          <span className="block font-medium">
                            {autoLines[l.key] === k.id ? "✓" : "+"} {kitLabel(k.name, l.service?.name)}
                          </span>
                          <span className="text-xs text-slate-500">
                            {k.rules.length} materiais
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
          {staleLines.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              A quantidade mudou desde que o kit foi aplicado (
              {staleLines.map((l) => l.service?.name).join(", ")}).
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={recalcKits}
              >
                Recalcular materiais
              </button>
            </div>
          )}

          {!clientBuys && staleItems.length > 0 && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              ⚠{" "}
              {staleItems.length === 1
                ? "1 material está"
                : `${staleItems.length} materiais estão`}{" "}
              com preço de mais de {STALE_PRICE_DAYS} dias (
              {staleItems
                .slice(0, 3)
                .map((i) => i.name)
                .join(", ")}
              {staleItems.length > 3 ? "…" : ""}). Vale conferir com a loja
              antes de enviar.
              {planning.isOwner && (
                <>
                  {" "}
                  <Link
                    href="/app/catalogo/materiais"
                    className="font-semibold underline"
                    target="_blank"
                  >
                    Atualizar preços
                  </Link>
                </>
              )}
            </div>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setShowItems(!showItems)}
              aria-expanded={showItems}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm hover:border-slate-300"
            >
              <span className="min-w-0">
                <span className="font-semibold text-slate-900">Lista de materiais</span>{" "}
                <span className="text-slate-500">({items.length} {items.length === 1 ? "item" : "itens"})</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {!clientBuys && <strong className="tabular-nums text-slate-900">{formatMoney(totals.materialsCents)}</strong>}
                <span className="font-medium text-brand">{showItems ? "Fechar ▴" : "Ver e editar ▾"}</span>
              </span>
            </button>
          )}
          {(showItems || items.length === 0) && (
            <div className={items.length ? "mt-3" : ""}>
          {items.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="w-24">Qtd</th>
                    <th className="w-32">
                      {clientBuys
                        ? "Preço ref."
                        : showProfit
                          ? "Custo un."
                          : "Preço un."}
                    </th>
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
                          className="input w-16 min-w-[4rem] px-2 py-1 sm:w-20"
                          inputMode="decimal"
                          value={it.quantity}
                          aria-label={`Quantidade de ${it.name}`}
                          onChange={(e) => {
                            stopAuto(it.fromKit);
                            setItems((p) =>
                              p.map((x, i) =>
                                i === idx
                                  ? { ...x, quantity: e.target.value }
                                  : x,
                              ),
                            );
                          }}
                        />
                      </td>
                      <td>
                        {it.materialId ? (
                          <span className="tabular-nums text-slate-600">
                            {formatMoney(
                              showProfit
                                ? parseMoneyToCents(it.unitPrice)
                                : Math.round(
                                    parseMoneyToCents(it.unitPrice) *
                                      (1 + markupPct / 100),
                                  ),
                            )}
                          </span>
                        ) : (
                          <input
                            className="input px-2 py-1"
                            inputMode="decimal"
                            value={it.unitPrice}
                            aria-label={`Preço de ${it.name}`}
                            onChange={(e) =>
                              setItems((p) =>
                                p.map((x, i) =>
                                  i === idx
                                    ? { ...x, unitPrice: e.target.value }
                                    : x,
                                ),
                              )
                            }
                          />
                        )}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatMoney(totals.items[idx]?.totalCents ?? 0)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-slate-400 hover:text-red-600"
                          aria-label={`Remover ${it.name}`}
                          onClick={() => {
                            stopAuto(it.fromKit);
                            setItems((p) => p.filter((_, i) => i !== idx));
                          }}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
              Nenhum material. Aplique um kit, escolha do catálogo ou adicione
              um item avulso.
            </p>
          )}

          <div className="mt-4 grid gap-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Do catálogo
              </div>
              <div className="flex gap-2">
                <select
                  className="input"
                  value={addMat}
                  onChange={(e) => setAddMat(e.target.value)}
                  aria-label="Material do catálogo"
                >
                  <option value="">Escolha um material…</option>
                  {Object.entries(
                    groupBy(
                      materials.filter((m) => m.active),
                      (m) => m.category,
                    ),
                  ).map(([cat, ms]) => (
                    <optgroup key={cat} label={cat}>
                      {ms.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.sku} · {m.name} ({m.packageLabel}) —{" "}
                          {formatMoney(
                            showProfit
                              ? m.priceCents
                              : Math.round(
                                  m.priceCents * (1 + markupPct / 100),
                                ),
                          )}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <input
                  className="input w-20"
                  inputMode="decimal"
                  value={addMatQty}
                  onChange={(e) => setAddMatQty(e.target.value)}
                  aria-label="Quantidade"
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={addMaterial}
                  disabled={!addMat}
                >
                  Adicionar
                </button>
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Item avulso
              </div>
              <div className="grid grid-cols-6 gap-2">
                <input
                  className="input col-span-6 sm:col-span-3"
                  placeholder="Descrição"
                  value={custom.name}
                  onChange={(e) =>
                    setCustom({ ...custom, name: e.target.value })
                  }
                />
                <input
                  className="input col-span-2 sm:col-span-1"
                  placeholder="Qtd"
                  inputMode="decimal"
                  value={custom.quantity}
                  onChange={(e) =>
                    setCustom({ ...custom, quantity: e.target.value })
                  }
                />
                <input
                  className="input col-span-2 sm:col-span-1"
                  placeholder="R$"
                  inputMode="decimal"
                  value={custom.unitPrice}
                  onChange={(e) =>
                    setCustom({ ...custom, unitPrice: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="btn-secondary col-span-2 sm:col-span-1"
                  onClick={addCustom}
                  disabled={!custom.name.trim()}
                >
                  +
                </button>
              </div>
            </div>
          </div>
            </div>
          )}
          {!clientBuys && (
            <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5">
              <div>
                <button
                  type="button"
                  onClick={() => setShowProfit(!showProfit)}
                  aria-expanded={showProfit}
                  className="text-xs text-slate-400 hover:text-slate-600"
                  title="Mostra custo, margem e lucro dos materiais"
                >
                  {showProfit
                    ? "▾ Ocultar detalhes internos"
                    : "▸ Detalhes internos"}
                </button>
                {showProfit && (
                  <div className="mt-3 grid gap-4 sm:grid-cols-3">
                    <Input
                      label="Margem sobre materiais (%)"
                      value={markup}
                      onChange={setMarkup}
                      inputMode="decimal"
                      placeholder="0"
                      hint={`Padrão da empresa: ${formatNumber(planning.markupDefault)}%.`}
                    />
                    <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900 sm:col-span-2">
                      Custo dos materiais{" "}
                      <strong>{formatMoney(totals.materialsCostCents)}</strong>{" "}
                      · vendido por{" "}
                      <strong>{formatMoney(totals.materialsCents)}</strong> ·
                      lucro{" "}
                      <strong>
                        {formatMoney(
                          totals.materialsCents - totals.materialsCostCents,
                        )}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 text-sm font-semibold text-slate-800">
                  Frete dos materiais
                </div>
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-600">
                      Saída:{" "}
                      {editOrigin ? (
                        <span className="text-slate-500">informe abaixo</span>
                      ) : (
                        <strong className="text-slate-800">
                          {[ca.street, ca.number].filter(Boolean).join(", ") ||
                            `CEP ${ca.zip}`}
                          {ca.city ? ` — ${ca.city}` : ""}
                        </strong>
                      )}
                    </span>
                    {!editOrigin && (
                      <button
                        type="button"
                        className="text-xs text-brand underline"
                        onClick={() => setEditOrigin(true)}
                      >
                        Sair de outro endereço
                      </button>
                    )}
                  </div>
                  {editOrigin && (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <label className="col-span-2 block">
                        <span className="label">CEP de saída</span>
                        <MaskedInput
                          mask="cep"
                          value={origin.zip}
                          onValue={(v) => setOrigin({ ...origin, zip: v })}
                        />
                      </label>
                      <Input
                        label="Número"
                        value={origin.number}
                        onChange={(v) => setOrigin({ ...origin, number: v })}
                      />
                      {!ca.zip && (
                        <p className="col-span-3 text-xs text-slate-500">
                          Dica:{" "}
                          {planning.isOwner ? (
                            <Link
                              className="text-brand underline"
                              href="/app/empresa/materiais"
                            >
                              cadastre a saída do material
                            </Link>
                          ) : (
                            "peça ao administrador para cadastrar o endereço da empresa"
                          )}{" "}
                          para não precisar digitar sempre.
                        </p>
                      )}
                    </div>
                  )}
                  <div className="mt-1 text-slate-600">
                    Destino:{" "}
                    <strong className="text-slate-800">
                      {[address.street, address.number, address.city]
                        .filter(Boolean)
                        .join(", ") || "endereço da obra (seção 2)"}
                    </strong>
                  </div>
                </div>
                <div className="mt-3 grid items-end gap-3 sm:grid-cols-3">
                  <Input
                    label="Distância (km, só ida)"
                    value={freightKm}
                    onChange={kmChanged}
                    inputMode="decimal"
                    placeholder="0"
                  />
                  <Input
                    label="Valor do frete (R$)"
                    value={freight}
                    onChange={setFreight}
                    inputMode="decimal"
                    placeholder="0,00"
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={calcDistance}
                    disabled={distPending}
                  >
                    {distPending ? "Calculando..." : "📍 Calcular distância"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {planning.freightPerKm > 0
                    ? `${formatMoney(Math.round(planning.freightPerKm * 100))} por km${planning.freightRoundTrip ? ", ida e volta" : ""}${planning.freightMin > 0 ? `, mínimo de ${formatMoney(Math.round(planning.freightMin * 100))}` : ""}. Os km e o valor do frete podem ser ajustados à mão.`
                    : "Sem valor por km cadastrado: digite o frete à mão" +
                      (planning.isOwner
                        ? " ou configure em Configurações da empresa."
                        : ".")}
                </p>
                {distMsg && (
                  <p
                    className={cn(
                      "mt-1 text-sm",
                      distMsg.ok ? "text-emerald-700" : "text-red-600",
                    )}
                  >
                    {distMsg.text}
                  </p>
                )}
                {(address.zip || address.street) &&
                  (origin.zip || ca.street) && (
                    <a
                      href={googleMapsRoute(
                        origin.zip === ca.zip && origin.number === ca.number
                          ? ca
                          : { zip: origin.zip, number: origin.number },
                        address,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-xs text-brand underline"
                    >
                      Conferir a rota no Google Maps ↗
                    </a>
                  )}
              </div>
            </div>
          )}
        </Section>

        <Section title="5. Prazo e local da obra">
          <p className="-mt-2 mb-4 text-sm text-slate-500">
            Combine com o cliente antes de enviar: aparece na proposta e vira a
            agenda da obra.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Início previsto *"
              type="date"
              value={startDate}
              onChange={setStartDate}
            />
            <Input
              label="Término previsto *"
              type="date"
              value={endDate}
              onChange={setEndDate}
              min={startDate || undefined}
            />
          </div>
          <QuickDates
            startDate={startDate}
            workDays={workDays}
            onStart={(d) => {
              setStartDate(d);
              if (endDate && endDate < d) setEndDate("");
            }}
            onEnd={setEndDate}
          />
          {period && (
            <div
              className={cn(
                "mt-3 rounded-lg px-3 py-2 text-sm",
                period.full > 0
                  ? "bg-red-50 text-red-800"
                  : period.busy > 0 || period.proposals > 0
                    ? "bg-amber-50 text-amber-900"
                    : "bg-emerald-50 text-emerald-800",
              )}
            >
              {period.full > 0
                ? `Atenção: em ${period.full} de ${period.workingDays} dias de trabalho a equipe já está no limite de ${period.capacity} obras ao mesmo tempo.`
                : period.busy > 0
                  ? `Em ${period.busy} de ${period.workingDays} dias já há outra obra acontecendo (limite: ${period.capacity}).`
                  : `Agenda livre nesse período (${period.workingDays} dias de trabalho).`}
              {period.proposals > 0 &&
                ` Há propostas enviadas que também usam ${period.proposals === 1 ? "1 desses dias" : `${period.proposals} desses dias`}.`}{" "}
              {planning.canSeeAgenda && (
                <a
                  href={`/app/agenda?mes=${startDate.slice(0, 7)}`}
                  target="_blank"
                  rel="noopener"
                  className="font-medium underline"
                >
                  Ver agenda
                </a>
              )}
            </div>
          )}
          <details className="group mt-4" open={moreWork}>
            <summary className="cursor-pointer select-none text-sm font-medium text-brand">
              Dias, horário e detalhes do local{" "}
              <span className="font-normal text-slate-500">
                ({workDays.map((d) => WEEK[d]).join(", ")} · {workStart}–{workEnd})
              </span>
            </summary>
          <div className="mt-4">
            <span className="label">Dias de trabalho na obra</span>
            <div className="flex flex-wrap gap-2">
              {WEEK.map((d, i) => {
                const on = workDays.includes(i);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setWorkDays(
                        on
                          ? workDays.filter((x) => x !== i)
                          : [...workDays, i].sort(),
                      )
                    }
                    className={cn(
                      "min-w-12 rounded-lg border px-3 py-2 text-sm font-medium",
                      on
                        ? "border-brand bg-brand text-brand-contrast"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Input
              label="Horário: das"
              type="time"
              value={workStart}
              onChange={setWorkStart}
            />
            <Input
              label="até"
              type="time"
              value={workEnd}
              onChange={setWorkEnd}
            />
            <label className="block">
              <span className="label">Tipo de local</span>
              <select
                className="input"
                value={siteType}
                onChange={(e) => setSiteType(e.target.value)}
              >
                <option value="">Escolha…</option>
                {[
                  ...new Set([...SITE_TYPES, ...(siteType ? [siteType] : [])]),
                ].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 block">
            <span className="label">Regras e acesso ao local</span>
            <textarea
              className="input min-h-20"
              value={siteNotes}
              maxLength={600}
              onChange={(e) => setSiteNotes(e.target.value)}
              placeholder="Ex.: condomínio permite barulho das 9h às 17h; cadastrar a equipe na portaria; usar o elevador de serviço; vaga para descarga."
            />
          </label>
          </details>
        </Section>

        <Section title="6. Ajustes e observações">
          <details className="group" open={moreAdjust}>
            <summary className="cursor-pointer select-none text-sm font-medium text-brand">
              Desconto, valor adicional, validade e observações
              <span className="font-normal text-slate-500"> (opcional · validade {validity || defaultValidity} dias)</span>
            </summary>
            <div className="mt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Descrição do custo adicional"
              value={extraLabel}
              onChange={setExtraLabel}
              placeholder="Ex.: frete, caçamba"
            />
            <Input
              label="Valor adicional (R$)"
              value={extra}
              onChange={setExtra}
              inputMode="decimal"
              placeholder="0,00"
            />
            <Input
              label="Desconto (%)"
              value={discount}
              onChange={setDiscount}
              inputMode="decimal"
              placeholder="0"
              hint={
                role === "COLLABORATOR" ? `Máximo ${maxDiscount}%` : undefined
              }
              error={discountTooHigh ? `Máximo ${maxDiscount}%` : undefined}
            />
            <Input
              label="Validade da proposta (dias)"
              value={validity}
              onChange={setValidity}
              inputMode="numeric"
            />
            {role !== "COLLABORATOR" && members.length > 0 && (
              <label className="block sm:col-span-2">
                <span className="label">Responsável</span>
                <select
                  className="input"
                  value={assignedToId}
                  onChange={(e) => setAssignedToId(e.target.value)}
                >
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
            <textarea
              className="input min-h-24"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={3000}
              placeholder="Prazo de execução, o que está incluso, condições..."
            />
          </label>
            </div>
          </details>
        </Section>
      </div>

      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-800">Resumo</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <Row
              label={
                lines.length > 1 ? `Serviços (${lines.length})` : "Serviço"
              }
              value={formatMoney(totals.serviceCents)}
            />
            {clientBuys ? (
              <Row
                label={`Materiais (${items.length}) — cliente compra`}
                value="fora do total"
                className="text-slate-400"
              />
            ) : (
              <Row
                label={`Materiais (${items.length})`}
                value={formatMoney(totals.materialsCents)}
              />
            )}
            {totals.freightCents > 0 && (
              <Row
                label="Frete dos materiais"
                value={formatMoney(totals.freightCents)}
              />
            )}
            {totals.extraCents > 0 && (
              <Row
                label={extraLabel || "Adicional"}
                value={formatMoney(totals.extraCents)}
              />
            )}
            <Row
              label="Subtotal"
              value={formatMoney(totals.subtotalCents)}
              strong
            />
            {totals.discountCents > 0 && (
              <Row
                label={`Desconto (${formatNumber(parseDecimal(discount))}%)`}
                value={`− ${formatMoney(totals.discountCents)}`}
                className="text-emerald-700"
              />
            )}
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-medium text-slate-600">Total</span>
            <span className="text-2xl font-bold tabular-nums">
              {formatMoney(totals.totalCents)}
            </span>
          </div>
          {totalQty > 0 && totals.totalCents > 0 && firstLine.service && (
            <p className="mt-1 text-right text-xs text-slate-500">
              {formatMoney(Math.round(totals.totalCents / totalQty))} por{" "}
              {unitShort(firstLine.service.unit)}
            </p>
          )}
          {clientBuys && items.length > 0 && (
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Lista de compra do cliente: {items.length}{" "}
              {items.length === 1 ? "item" : "itens"} (vai sem preços).
              Referência interna: cerca de {formatMoney(totals.materialsCents)}.
            </p>
          )}
          {showProfit &&
            !clientBuys &&
            totals.materialsCents > totals.materialsCostCents && (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                Lucro nos materiais:{" "}
                {formatMoney(totals.materialsCents - totals.materialsCostCents)}{" "}
                (o cliente não vê).
              </p>
            )}
          {(!startDate || !endDate) && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Falta combinar o início e o término previstos (seção 5) para poder
              enviar ao cliente.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          {role !== "COLLABORATOR" && (
            <button
              type="button"
              className="btn mt-5 w-full bg-[#25D366] py-2.5 text-white hover:bg-[#1ebe57]"
              onClick={() => save(true)}
              disabled={pending}
            >
              {pending ? "Salvando..." : "Salvar e enviar ao cliente"}
            </button>
          )}
          <button
            type="button"
            className={cn(role !== "COLLABORATOR" ? "btn-secondary mt-2" : "btn-primary mt-5", "w-full py-2.5")}
            onClick={() => save()}
            disabled={pending}
          >
            {pending
              ? "Salvando..."
              : initial.id
                ? "Salvar alterações"
                : role !== "COLLABORATOR"
                  ? "Só salvar (enviar depois)"
                  : "Salvar orçamento"}
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            {role === "COLLABORATOR"
              ? "Depois de salvar, envie para o gestor aprovar."
              : "“Salvar e enviar” já gera o link de assinatura e abre o botão do WhatsApp."}
          </p>
        </div>
      </aside>
    </div>
  );
}

function googleMapsRoute(from: Address, to: Address) {
  const line = (a: Address) =>
    [
      [a.street, a.number].filter(Boolean).join(", "),
      a.district,
      a.city,
      a.state,
      a.zip,
    ]
      .filter(Boolean)
      .join(", ");
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent(line(from))}&destination=${encodeURIComponent(line(to))}`;
}

function groupBy<T>(arr: T[], fn: (x: T) => string) {
  return arr.reduce<Record<string, T[]>>((acc, x) => {
    (acc[fn(x)] ??= []).push(x);
    return acc;
  }, {});
}

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Atalhos de data: um toque em vez de abrir o calendário (bem mais rápido no celular). */
function QuickDates({ startDate, workDays, onStart, onEnd }: { startDate: string; workDays: number[]; onStart: (d: string) => void; onEnd: (d: string) => void }) {
  const today = new Date();
  const plus = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };
  const nextMonday = plus(((8 - today.getDay()) % 7) || 7);
  const starts: [string, Date][] = [
    ["Amanhã", plus(1)],
    ["Próxima segunda", nextMonday],
    ["Em 7 dias", plus(7)],
    ["Em 15 dias", plus(15)],
  ];
  /** Conta só os dias de trabalho da obra (ex.: seg a sex). */
  function endAfter(days: number) {
    const d = new Date(`${startDate}T12:00:00`);
    let left = days;
    if (workDays.includes(d.getDay())) left--;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      if (workDays.includes(d.getDay())) left--;
    }
    return isoDay(d);
  }
  const chip = "rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-brand hover:text-brand";
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500">Início:</span>
        {starts.map(([label, d]) => (
          <button key={label} type="button" className={chip} onClick={() => onStart(isoDay(d))}>
            {label}
          </button>
        ))}
      </div>
      {startDate && workDays.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">Duração:</span>
          {[1, 2, 3, 5, 10, 15].map((n) => (
            <button key={n} type="button" className={chip} onClick={() => onEnd(endAfter(n))}>
              {n} {n === 1 ? "dia" : "dias"}
            </button>
          ))}
          <span className="text-xs text-slate-400">de trabalho</span>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-sm font-semibold text-slate-800">{title}</h2>
      {children}
    </section>
  );
}

function Row({
  label,
  value,
  strong,
  className,
}: {
  label: string;
  value: string;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt className={strong ? "font-medium text-slate-800" : "text-slate-500"}>
        {label}
      </dt>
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
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className={cn("input", error && "border-red-400")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {error ? (
        <span className="mt-1 block text-xs text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

function ClientPicker({
  value,
  onChange,
}: {
  value: ClientRef | null;
  onChange: (c: ClientRef | null) => void;
}) {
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
          <div className="text-xs text-slate-500">
            {[formatPhone(value.phone), value.email]
              .filter(Boolean)
              .join(" · ") || "Sem contato"}
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={() => onChange(null)}
        >
          Trocar
        </button>
      </div>
    );
  }
  return (
    <div>
      <input
        className="input"
        placeholder="Buscar por nome, telefone ou e-mail"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Buscar cliente"
      />
      <ul className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {results.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className="w-full px-4 py-2.5 text-left hover:bg-slate-50"
              onClick={() => onChange(c)}
            >
              <span className="block text-sm font-medium">{c.name}</span>
              <span className="text-xs text-slate-500">
                {[formatPhone(c.phone), c.email].filter(Boolean).join(" · ")}
              </span>
            </button>
          </li>
        ))}
        {!results.length && (
          <li className="px-4 py-3 text-sm text-slate-500">
            {loading ? "Buscando..." : "Nenhum cliente encontrado."}
          </li>
        )}
      </ul>
    </div>
  );
}

export function AddressFields({
  value,
  onChange,
}: {
  value: Address;
  onChange: (a: Address) => void;
}) {
  const [loading, setLoading] = useState(false);
  const set = (k: keyof Address) => (v: string) =>
    onChange({ ...value, [k]: v });
  async function lookup() {
    const cep = (value.zip ?? "").replace(/\D/g, "");
    if (cep.length !== 8) return;
    setLoading(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (!d.erro)
        onChange({
          ...value,
          street: d.logradouro || value.street,
          district: d.bairro || value.district,
          city: d.localidade || value.city,
          state: d.uf || value.state,
        });
    } catch {
      /* sem internet ou CEP inválido: preenchimento manual */
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <label className="block sm:col-span-3">
        <span className="label">CEP</span>
        <div className="flex gap-2">
          <MaskedInput
            mask="cep"
            value={value.zip ?? ""}
            onValue={set("zip")}
            onBlur={lookup}
          />
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={lookup}
            disabled={loading}
          >
            {loading ? "..." : "Buscar"}
          </button>
        </div>
      </label>
      <div className="sm:col-span-3">
        <Input
          label="Rua"
          value={value.street ?? ""}
          onChange={set("street")}
        />
      </div>
      <div className="sm:col-span-1">
        <Input
          label="Número"
          value={value.number ?? ""}
          onChange={set("number")}
        />
      </div>
      <div className="sm:col-span-2">
        <Input
          label="Complemento"
          value={value.complement ?? ""}
          onChange={set("complement")}
        />
      </div>
      <div className="sm:col-span-3">
        <Input
          label="Bairro"
          value={value.district ?? ""}
          onChange={set("district")}
        />
      </div>
      <div className="sm:col-span-4">
        <Input label="Cidade" value={value.city ?? ""} onChange={set("city")} />
      </div>
      <div className="sm:col-span-2">
        <Input
          label="UF"
          value={value.state ?? ""}
          onChange={(v) => set("state")(v.toUpperCase().slice(0, 2))}
        />
      </div>
    </div>
  );
}
