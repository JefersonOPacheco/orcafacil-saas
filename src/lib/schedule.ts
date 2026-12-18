const NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Segunda a sexta", "Segunda a sábado", "Seg, Qua e Sex"... */
export function describeDays(days: number[] | null | undefined) {
  const d = [...new Set(days ?? [])].filter((x) => x >= 0 && x <= 6).sort();
  if (!d.length) return "A combinar";
  if (d.length === 7) return "Todos os dias";
  const consecutive = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (consecutive && d.length >= 3) return `${cap(NAMES[d[0]])} a ${NAMES[d[d.length - 1]]}`;
  const names = d.map((x) => SHORT[x]);
  return names.length === 1 ? cap(NAMES[d[0]]) : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const SITE_TYPES = [
  "Casa",
  "Casa em condomínio",
  "Apartamento",
  "Comércio / loja",
  "Escritório / sala comercial",
  "Galpão / indústria",
  "Obra nova (em construção)",
  "Outro",
];
