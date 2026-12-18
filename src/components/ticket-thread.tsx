import { formatDate } from "./ui";

type Msg = { id: string; authorName: string; fromPlatform: boolean; body: string; hasImage: boolean; context: string; createdAt: Date };

/** Conversa do chamado: mensagens da empresa de um lado, do suporte do outro. */
export function TicketThread({ messages, viewer }: { messages: Msg[]; viewer: "company" | "platform" }) {
  return (
    <ol className="space-y-4">
      {messages.map((msg) => {
        const mine = viewer === "company" ? !msg.fromPlatform : msg.fromPlatform;
        return (
          <li key={msg.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${mine ? "rounded-br-sm bg-brand text-brand-contrast" : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"}`}>
              <div className={`mb-1 text-xs font-semibold ${mine ? "opacity-80" : "text-slate-500"}`}>
                {msg.fromPlatform ? "Suporte OrçaFácil" : msg.authorName} · {formatDate(msg.createdAt, true)}
              </div>
              <p className="whitespace-pre-line leading-relaxed">{msg.body}</p>
              {msg.hasImage && (
                <a href={`/api/suporte/imagem/${msg.id}`} target="_blank" rel="noopener noreferrer" className="mt-2 block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/suporte/imagem/${msg.id}`} alt="Print anexado" className="max-h-64 rounded-lg border border-black/10 bg-white object-contain" />
                </a>
              )}
              {viewer === "platform" && msg.context && <div className="mt-2 break-all text-[11px] opacity-70">{msg.context}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
