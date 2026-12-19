"use client";
import { useEffect, useRef, useState } from "react";
import { X, Send, RotateCw, Trash2 } from "lucide-react";
import { conversarIA } from "@/app/painel/actions-ia";

type M = { role: "user" | "assistant"; content: string; prov?: string };
const SUGESTOES = ["O que está atrasado esta semana?", "Quais clientes ainda têm posts para aprovar?", "Quanto falta para a meta do ano?", "Ideias de pauta para a TOCA em janeiro"];

/** Ícone da IA no canto do painel: abre uma conversa com a assistente da Rhema. */
export default function AssistenteIA() {
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<M[]>([]);
  const [txt, setTxt] = useState("");
  const [carregando, setCarregando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const s = sessionStorage.getItem("rhema-ia"); if (s) setMsgs(JSON.parse(s)); } catch {} }, []);
  useEffect(() => { try { sessionStorage.setItem("rhema-ia", JSON.stringify(msgs.slice(-30))); } catch {} fim.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, carregando]);

  async function enviar(p?: string) {
    const pergunta = (p ?? txt).trim();
    if (!pergunta || carregando) return;
    setTxt("");
    const hist = msgs.map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: pergunta }]);
    setCarregando(true);
    const r: any = await conversarIA(hist, pergunta);
    setCarregando(false);
    setMsgs((m) => [...m, { role: "assistant", content: r.ok ? r.texto : `⚠️ ${r.erro}`, prov: r.ok ? r.provedor : undefined }]);
  }

  return (
    <>
      <button type="button" className={`ia-fab ${aberto ? "on" : ""}`} onClick={() => setAberto((v) => !v)} aria-label={aberto ? "Fechar a Lilás" : "Falar com a Lilás"} title="Falar com a Lilás">
        {aberto ? <X size={22} /> : <img src="/lilas-96.png" alt="" />}
      </button>
      {aberto && (
        <div className="ia-chat" role="dialog" aria-label="Lilás, a IA da Rhema">
          <header>
            <span className="row" style={{ gap: 10 }}><img src="/lilas-96.png" alt="" className="ia-avatar" /><span className="stack" style={{ gap: 0 }}><b>Lilás</b><small className="apagado" style={{ fontSize: 11.5 }}>a IA da Rhema</small></span></span>
            {msgs.length > 0 && <button type="button" className="ia-limpar" onClick={() => setMsgs([])} aria-label="Limpar conversa" title="Limpar conversa"><Trash2 size={15} /></button>}
          </header>
          <div className="ia-msgs">
            {!msgs.length && (
              <div className="ia-boas">
                <img src="/lilas.png" alt="Lilás acenando" className="ia-ola" />
                <p><b>Oi! Eu sou a Lilás.</b> Pergunte sobre clientes, entregas, agenda, financeiro ou CRM. Também ajudo com pautas, legendas e mensagens.</p>
                <div className="ia-sug">{SUGESTOES.map((s) => <button type="button" key={s} onClick={() => enviar(s)}>{s}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`ia-msg ${m.role}`}>
                {m.role === "assistant" && <img src="/lilas-96.png" alt="" className="ia-avatar mini" />}
                <div className="ia-bolha"><p>{m.content}</p>{m.prov && <small>Lilás · {m.prov}</small>}</div>
              </div>
            ))}
            {carregando && <div className="ia-msg assistant"><img src="/lilas-96.png" alt="" className="ia-avatar mini" /><div className="ia-bolha"><p className="row" style={{ gap: 8 }}><RotateCw size={14} className="gira" />A Lilás está pensando...</p></div></div>}
            <div ref={fim} />
          </div>
          <form className="ia-entrada" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
            <textarea value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Pergunte para a Lilás..." rows={1} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }} />
            <button type="submit" disabled={!txt.trim() || carregando} aria-label="Enviar"><Send size={17} /></button>
          </form>
        </div>
      )}
    </>
  );
}
