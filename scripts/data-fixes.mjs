// Correções de dados que rodam UMA vez, depois das migrações (tabela data_fixes guarda o que já rodou).
// Cuidado: só mexer em dado de forma segura e repetível; nunca apagar nada aqui.

const LOWER_WORDS = new Set(["da", "de", "do", "das", "dos", "e", "di", "du", "del", "della", "van", "von", "y"]);

/** Igual a formatPersonName em src/lib/br.ts (aqui em JS puro, sem TypeScript). */
export function formatPersonName(raw) {
  const words = raw.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR").split(" ");
  const cap = (w) => w.replace(/(^|[-'’])(\p{L})/gu, (_, sep, ch) => sep + ch.toLocaleUpperCase("pt-BR"));
  return words
    .map((w, i) => {
      if (!w) return w;
      if (i > 0 && LOWER_WORDS.has(w)) return w;
      if (/^d['’]\p{L}/u.test(w)) return "d" + w[1] + w.charAt(2).toLocaleUpperCase("pt-BR") + w.slice(3);
      return cap(w);
    })
    .join(" ");
}

/** Kits do catálogo padrão: nome antigo → nome novo (começa pelo nome do serviço). */
const KIT_RENAMES = [
  ["Parede simples 48 mm", "Parede de drywall — simples 48 mm"],
  ["Parede acústica 70 mm com lã de vidro", "Parede de drywall — acústica com lã de vidro"],
  ["Parede para área úmida", "Parede de drywall — banheiro e cozinha (placa verde)"],
  ["Parede para banheiro e cozinha (placa verde)", "Parede de drywall — banheiro e cozinha (placa verde)"],
  ["Forro estruturado F530", "Forro de drywall (teto rebaixado) — liso"],
  ["Forro liso com cantoneira", "Forro de drywall (teto rebaixado) — liso"],
  ["Forro com tabica (efeito flutuante)", "Forro de drywall (teto rebaixado) — com tabica (efeito flutuante)"],
  ["Sanca (por metro)", "Sanca de drywall"],
  ["Cortineiro (por metro)", "Cortineiro de drywall"],
  ["Revestimento com perfil ômega", "Revestimento de parede em drywall"],
  ["Nicho (por unidade, até 60 × 40 cm)", "Nicho de drywall"],
];

const FIXES = [
  {
    name: "2026-12-19-nomes-de-pessoas",
    async run(c) {
      let n = 0;
      for (const table of ["clients", "users", "platform_leads"]) {
        const { rows } = await c.query(`select id, name from ${table}`);
        for (const r of rows) {
          const f = formatPersonName(r.name ?? "");
          if (f && f !== r.name) {
            await c.query(`update ${table} set name = $1 where id = $2`, [f, r.id]);
            n++;
          }
        }
      }
      return `${n} nomes formatados`;
    },
  },
  {
    name: "2026-12-19-kits-com-nome-do-servico",
    async run(c) {
      let n = 0;
      for (const [from, to] of KIT_RENAMES) {
        // Só renomeia se a empresa ainda não tiver um kit com o nome novo.
        const r = await c.query(
          `update kits k set name = $2
           where k.name = $1 and not exists (select 1 from kits o where o.company_id = k.company_id and o.name = $2)`,
          [from, to],
        );
        n += r.rowCount ?? 0;
      }
      return `${n} kits renomeados`;
    },
  },
];

export async function runDataFixes(pool) {
  const c = await pool.connect();
  try {
    const { rows } = await c.query("select name from data_fixes");
    const done = new Set(rows.map((r) => r.name));
    for (const fix of FIXES) {
      if (done.has(fix.name)) continue;
      await c.query("begin");
      try {
        const msg = await fix.run(c);
        await c.query("insert into data_fixes (name) values ($1)", [fix.name]);
        await c.query("commit");
        console.log(`[migrate] correção ${fix.name}: ${msg}`);
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    }
  } finally {
    c.release();
  }
}
