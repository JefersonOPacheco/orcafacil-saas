import "server-only";
import nodemailer from "nodemailer";
import { headers } from "next/headers";

/**
 * Envio de e-mail por SMTP (funciona com Gmail, Outlook, Brevo, Resend, etc.).
 * Variáveis: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e, opcional, EMAIL_FROM.
 * Sem SMTP configurado, o sistema continua funcionando e mostra a senha na tela.
 */
export function emailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        // O Google mostra a senha de app em blocos com espaço ("abcd efgh ..."); os espaços não fazem parte dela.
        pass: /gmail\.com$/i.test(process.env.SMTP_HOST ?? "") ? process.env.SMTP_PASS!.replace(/\s+/g, "") : process.env.SMTP_PASS,
      },
    });
  }
  return transport;
}

export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  } catch {
    return "http://localhost:3000";
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Envia e devolve true/false — nunca derruba a ação principal se o e-mail falhar. */
export async function sendEmail(msg: { to: string; subject: string; html: string; text: string; fromName?: string; replyTo?: string }) {
  if (!emailConfigured()) return false;
  try {
    const address = process.env.EMAIL_FROM || process.env.SMTP_USER!;
    await getTransport().sendMail({
      from: { name: (msg.fromName || "OrçaFácil").replace(/["<>]/g, ""), address },
      to: msg.to,
      replyTo: msg.replyTo || undefined,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    });
    return true;
  } catch (e) {
    console.error("[email] falha ao enviar:", (e as Error).message);
    return false;
  }
}

export type Brand = { companyName: string; color?: string };

/** Modelo único de e-mail com a marca da empresa (nome e cor). */
export function brandedEmail(o: {
  brand: Brand;
  title: string;
  intro: string;
  rows?: [string, string][];
  button?: { label: string; url: string };
  /** Segundo link, mais discreto, abaixo do botão. */
  link?: { label: string; url: string };
  note?: string;
  monoRow?: string;
}) {
  const color = /^#[0-9a-f]{6}$/i.test(o.brand.color ?? "") ? o.brand.color! : "#1d4ed8";
  const rows = o.rows ?? [];
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:${color};color:#ffffff;padding:20px 24px;font-size:18px;font-weight:bold">${esc(o.brand.companyName)}</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 8px;font-size:20px">${esc(o.title)}</h1>
<p style="margin:0 0 16px;color:#475569;white-space:pre-line">${esc(o.intro)}</p>
${
  rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:8px">${rows
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;color:#64748b;font-size:13px;${i ? "border-top:1px solid #e2e8f0;" : ""}">${esc(k)}</td><td style="padding:10px 14px;font-weight:bold;font-size:14px;${i ? "border-top:1px solid #e2e8f0;" : ""}${k === o.monoRow ? "font-family:monospace;letter-spacing:1px;" : ""}">${esc(v)}</td></tr>`,
        )
        .join("")}</table>`
    : ""
}
${o.button ? `<p style="margin:20px 0"><a href="${esc(o.button.url)}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold">${esc(o.button.label)}</a></p>` : ""}
${o.link ? `<p style="margin:0 0 16px"><a href="${esc(o.link.url)}" style="color:${color};font-weight:bold">${esc(o.link.label)} →</a></p>` : ""}
${o.note ? `<p style="margin:0;color:#64748b;font-size:13px">${esc(o.note)}</p>` : ""}
</td></tr>
<tr><td style="padding:14px 24px;background:#f8fafc;color:#94a3b8;font-size:12px">E-mail automático enviado pelo sistema da ${esc(o.brand.companyName)}.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [o.title, "", o.intro, "", ...rows.map(([k, v]) => `${k}: ${v}`), o.button ? `\n${o.button.label}: ${o.button.url}` : "", o.link ? `${o.link.label}: ${o.link.url}` : "", o.note ? `\n${o.note}` : ""].join("\n");
  return { html, text };
}

type AccessEmail = {
  to: string;
  name: string;
  companyName: string;
  password: string;
  loginUrl: string;
  employeeCode?: string | null;
  color?: string;
  reset?: boolean;
  replyTo?: string;
};

/** E-mail com o login e a senha temporária (a pessoa cria a própria senha no primeiro acesso). */
export async function sendAccessEmail(a: AccessEmail) {
  const first = a.name.split(" ")[0];
  const title = a.reset ? "Sua senha foi redefinida" : `Bem-vindo(a) à equipe ${a.companyName}`;
  const intro = a.reset
    ? `Olá, ${first}! O administrador da ${a.companyName} gerou uma nova senha temporária para você.`
    : `Olá, ${first}! Seu acesso ao sistema da ${a.companyName} foi criado.`;
  const rows: [string, string][] = [
    ["Endereço", a.loginUrl],
    ["Login (e-mail)", a.to],
    ["Senha temporária", a.password],
  ];
  if (a.employeeCode) rows.push(["Matrícula", a.employeeCode]);
  const { html, text } = brandedEmail({
    brand: { companyName: a.companyName, color: a.color },
    title,
    intro,
    rows,
    monoRow: "Senha temporária",
    button: { label: "Entrar no sistema", url: a.loginUrl },
    note: "No primeiro acesso você vai criar a sua própria senha. Não compartilhe a senha temporária com ninguém.",
  });
  return sendEmail({ to: a.to, subject: a.reset ? `Nova senha de acesso — ${a.companyName}` : `Seu acesso ao sistema — ${a.companyName}`, html, text, fromName: a.companyName, replyTo: a.replyTo });
}
