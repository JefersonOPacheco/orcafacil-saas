import "server-only";
import ExcelJS from "exceljs";

export type ColType = "text" | "money" | "number" | "date" | "datetime";
export type Column = { header: string; type?: ColType; width?: number };
export type Cell = string | number | Date | null | undefined;

/** Evita que o Excel trate texto começando com = + - @ como fórmula ("CSV injection"). */
function safeText(v: string) {
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function fmtCsv(v: Cell, type: ColType = "text") {
  if (v === null || v === undefined || v === "") return "";
  if (v instanceof Date) {
    return type === "date"
      ? v.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
      : v.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  }
  if (typeof v === "number") return type === "money" ? v.toFixed(2).replace(".", ",") : String(v).replace(".", ",");
  return safeText(String(v));
}

/** CSV no padrão brasileiro do Excel: separador ";" e BOM para acentos. */
export function toCsv(columns: Column[], rows: Cell[][]) {
  const esc = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [columns.map((c) => esc(c.header)).join(";")];
  for (const r of rows) lines.push(r.map((v, i) => esc(fmtCsv(v, columns[i]?.type))).join(";"));
  return "\uFEFF" + lines.join("\r\n");
}

export async function toXlsx(sheetName: string, columns: Column[], rows: Cell[][]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "OrçaFácil";
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = columns.map((c) => ({
    header: c.header,
    width: c.width ?? Math.min(45, Math.max(12, c.header.length + 4)),
    style:
      c.type === "money"
        ? { numFmt: '"R$" #,##0.00' }
        : c.type === "date"
          ? { numFmt: "dd/mm/yyyy" }
          : c.type === "datetime"
            ? { numFmt: "dd/mm/yyyy hh:mm" }
            : {},
  }));
  for (const r of rows) {
    ws.addRow(
      r.map((v, i) => {
        if (v === null || v === undefined) return null;
        if (typeof v === "string") return columns[i]?.type === "text" || !columns[i]?.type ? safeText(v) : v;
        if (v instanceof Date && (columns[i]?.type === "date" || columns[i]?.type === "datetime")) {
          // Excel não guarda fuso: grava o horário de Brasília.
          return new Date(v.getTime() - 3 * 3600_000);
        }
        return v;
      }),
    );
  }
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Lê a primeira aba de um .xlsx como texto (para importar). */
export async function readXlsx(buf: Buffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
  } catch {
    throw new Error("Arquivo Excel inválido.");
  }
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const out: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let c = 1; c <= Math.min(row.cellCount, 50); c++) {
      const v = row.getCell(c).value as unknown;
      let s = "";
      if (v === null || v === undefined) s = "";
      else if (typeof v === "number") s = String(v);
      else if (v instanceof Date) s = v.toISOString().slice(0, 10);
      else if (typeof v === "object" && v && "result" in v) s = String((v as { result: unknown }).result ?? "");
      else if (typeof v === "object" && v && "richText" in v) s = (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
      else if (typeof v === "object" && v && "text" in v) s = String((v as { text: unknown }).text);
      else s = String(v);
      cells.push(s);
    }
    out.push(cells);
  });
  return out.slice(0, 2001);
}
