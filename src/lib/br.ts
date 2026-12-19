/**
 * Formatação de dados brasileiros: telefone, CPF/CNPJ e CEP.
 * Funções puras, usadas nos campos (máscara ao digitar), no servidor (ao salvar)
 * e na exibição (dados antigos, gravados antes da máscara).
 */

export const onlyDigits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/** Máscara progressiva enquanto a pessoa digita: (11) 98765-4321 / (11) 3456-7890. */
export function maskPhone(v: string) {
  let d = onlyDigits(v);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length === 0) return "";
  // 0800, 0300...: número nacional sem DDD.
  if (/^0[3589]00/.test(d)) return [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join(" ");
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (d.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

/** Formata um telefone completo; se não reconhecer o formato, devolve como veio. */
export function formatPhone(v: string | null | undefined) {
  const raw = (v ?? "").trim();
  let d = onlyDigits(raw);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) return maskPhone(d);
  if (d.length === 8) return `${d.slice(0, 4)}-${d.slice(4)}`;
  if (d.length === 9) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return raw;
}

/** Telefone com DDD (10 ou 11 dígitos, com ou sem o 55). */
export function isValidPhone(v: string) {
  let d = onlyDigits(v);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  return d.length === 10 || d.length === 11;
}

/** Máscara progressiva: até 11 dígitos vira CPF, acima vira CNPJ. */
export function maskDocument(v: string) {
  const d = onlyDigits(v).slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  }
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4")
    .replace(/\/(\d{4})(\d{1,2})$/, "/$1-$2");
}

export function formatDocument(v: string | null | undefined) {
  const raw = (v ?? "").trim();
  const d = onlyDigits(raw);
  return d.length === 11 || d.length === 14 ? maskDocument(d) : raw;
}

export function isValidCpf(v: string) {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function isValidCnpj(v: string) {
  const d = onlyDigits(v);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = w.reduce((s, x, i) => s + x * Number(d[i]), 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

/** Vazio é aceito (campo opcional); preenchido precisa ser CPF ou CNPJ válido. */
export function isValidDocument(v: string) {
  const d = onlyDigits(v);
  if (!d) return true;
  return d.length === 11 ? isValidCpf(d) : d.length === 14 ? isValidCnpj(d) : false;
}

export function maskCep(v: string) {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export const formatCep = (v: string | null | undefined) => (onlyDigits(v).length === 8 ? maskCep(v ?? "") : (v ?? "").trim());

const LOWER_WORDS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du", "del", "della", "van", "von", "y"]);

/**
 * Nome de pessoa padronizado: "joão DA silva" → "João da Silva".
 * Tira espaços sobrando e deixa a primeira letra de cada palavra maiúscula (menos da, de, do, dos, e…).
 * Também cuida de nomes compostos com hífen e apóstrofo ("ana-maria", "d'ávila").
 */
export function formatPersonName(raw: string) {
  const words = raw.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR").split(" ");
  const cap = (w: string) => w.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase("pt-BR"));
  return words
    .map((w, i) => {
      if (!w) return w;
      if (i > 0 && LOWER_WORDS.has(w)) return w;
      // d'ávila → d'Ávila
      if (/^d['’]\p{L}/u.test(w)) return "d" + w[1] + w.charAt(2).toLocaleUpperCase("pt-BR") + w.slice(3);
      return cap(w);
    })
    .join(" ");
}
