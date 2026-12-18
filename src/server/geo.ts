import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { onlyDigits } from "@/lib/br";

/**
 * Distância de estrada entre dois endereços (CEP + número), para o frete.
 * Serviços gratuitos: ViaCEP (CEP → rua), OpenStreetMap/Nominatim (rua → coordenadas)
 * e OSRM (rota de carro). Tudo com cache e tempo limite; se a rota falhar,
 * usa a distância em linha reta × 1,3. O valor sempre pode ser corrigido à mão.
 */

export type GeoAddress = { zip?: string; number?: string; street?: string; district?: string; city?: string; state?: string };
type Point = { lat: number; lon: number; label: string; precision: "endereco" | "rua" | "cidade" };

const TIMEOUT = 7000;
// O OpenStreetMap pede um contato no User-Agent: usa o e-mail de envio já configurado.
const userAgent = () => `OrcaFacil/1.0 (${process.env.GEO_CONTACT ?? process.env.SMTP_USER ?? "orcafacil"})`;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": userAgent(), Accept: "application/json", "Accept-Language": "pt-BR" }, signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

type ViaCep = { logradouro?: string; bairro?: string; localidade?: string; uf?: string; erro?: boolean };
type Nominatim = { lat: string; lon: string; display_name: string }[];

async function nominatim(params: Record<string, string>) {
  const qs = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "br", ...params });
  const r = await getJson<Nominatim>(`https://nominatim.openstreetmap.org/search?${qs}`);
  return r?.[0] ? { lat: Number(r[0].lat), lon: Number(r[0].lon), label: r[0].display_name } : null;
}

export async function geocode(a: GeoAddress): Promise<Point | null> {
  const zip = onlyDigits(a.zip);
  const number = (a.number ?? "").trim();
  const key = `${zip}|${number.toLowerCase()}|${(a.street ?? "").toLowerCase().trim()}|${(a.city ?? "").toLowerCase().trim()}`;
  const [hit] = await db.select().from(schema.geoCache).where(eq(schema.geoCache.key, key));
  if (hit) return { lat: hit.lat, lon: hit.lon, label: hit.label, precision: hit.precision as Point["precision"] };

  let street = a.street ?? "";
  let city = a.city ?? "";
  let state = a.state ?? "";
  if (zip.length === 8) {
    const v = await getJson<ViaCep>(`https://viacep.com.br/ws/${zip}/json/`);
    if (v && !v.erro) {
      street = v.logradouro || street;
      city = v.localidade || city;
      state = v.uf || state;
    }
  }
  if (!city) return null;

  let found: Omit<Point, "precision"> | null = null;
  let precision: Point["precision"] = "endereco";
  if (street) {
    found = await nominatim({ street: number ? `${number} ${street}` : street, city, state, country: "Brasil" });
    // No Brasil o mapa nem sempre tem o número da casa: aí o ponto cai em algum lugar da rua.
    if (found && number && !new RegExp(`(^|\\D)${number.replace(/\D/g, "")}(\\D|$)`).test(found.label)) precision = "rua";
    if (!found) {
      precision = "rua";
      found = await nominatim({ q: `${street}, ${city} - ${state}, Brasil` });
    }
  }
  if (!found) {
    precision = "cidade";
    found = await nominatim({ city, state, country: "Brasil" });
  }
  if (!found) return null;
  const point = { ...found, precision };
  await db
    .insert(schema.geoCache)
    .values({ key, lat: point.lat, lon: point.lon, label: point.label.slice(0, 300), precision })
    .onConflictDoNothing();
  return point;
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function roadKm(a: Point, b: Point) {
  const r = await getJson<{ code: string; routes?: { distance: number }[] }>(
    `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&alternatives=false`,
  );
  const m = r?.code === "Ok" ? r.routes?.[0]?.distance : undefined;
  return typeof m === "number" ? m / 1000 : null;
}

export type DistanceResult =
  | { ok: true; km: number; method: "rota" | "linha-reta"; approximate: boolean; note: string; from: string; to: string }
  | { ok: false; error: string };

/** Distância só de ida, em km (uma casa decimal). */
export async function distanceKm(from: GeoAddress, to: GeoAddress): Promise<DistanceResult> {
  // Em sequência: o OpenStreetMap pede no máximo uma consulta por segundo.
  const a = await geocode(from);
  const b = a ? await geocode(to) : null;
  if (!a) return { ok: false, error: "Não encontramos o endereço de saída. Confira o CEP e o número da empresa." };
  if (!b) return { ok: false, error: "Não encontramos o endereço da obra. Confira o CEP e o número." };
  const approximate = a.precision === "cidade" || b.precision === "cidade";
  const streetOnly = !approximate && (a.precision === "rua" || b.precision === "rua");
  const road = await roadKm(a, b);
  const km = Math.round((road ?? haversineKm(a, b) * 1.3) * 10) / 10;
  const notes: string[] = [];
  if (!road) notes.push("rota indisponível agora: estimativa pela distância em linha reta");
  if (approximate) notes.push("endereço localizado só pela cidade, confira os km");
  if (streetOnly) notes.push("o mapa não tem o número exato, então pode variar um pouco em ruas longas");
  const short = (l: string) => l.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 3).join(", ");
  return { ok: true, km, method: road ? "rota" : "linha-reta", approximate, note: notes.join("; "), from: short(a.label), to: short(b.label) };
}
