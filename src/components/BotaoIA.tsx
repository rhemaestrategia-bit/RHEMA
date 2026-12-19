"use client";
import { useRef, useState } from "react";
import { Sparkles, Copy, Check, RotateCw, MessageCircle } from "lucide-react";
import { iaPost, iaLead, iaAnalise, iaPautas, aplicarPautas } from "@/app/painel/actions-ia";

type Tipo = "legenda" | "roteiro" | "tema" | "lead" | "analise" | "pautas";
const ROTULO: Record<Tipo, string> = { legenda: "Gerar legenda", roteiro: "Gerar roteiro", tema: "Sugerir temas", lead: "Sugerir mensagem", analise: "Escrever análise do mês", pautas: "Sugerir pautas do mês" };

/**
 * Botão "✨ com IA". Preenche o campo `alvo` do mesmo formulário (legenda, roteiro)
 * ou mostra o resultado para copiar/usar (temas, mensagem, análise, pautas).
 */
export default function BotaoIA({ tipo, tarefaId, leadId, clienteId, mes, alvo, telefone, rotulo }: { tipo: Tipo; tarefaId?: string; leadId?: string; clienteId?: string; mes?: string; alvo?: string; telefone?: string | null; rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const [pedido, setPedido] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [res, setRes] = useState<{ texto: string; provedor: string; ids?: string[] } | null>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  async function gerar() {
    setCarregando(true); setErro(""); setRes(null);
    const r: any = tipo === "lead" ? await iaLead(leadId!, pedido)
      : tipo === "analise" ? await iaAnalise(clienteId!, mes!, pedido)
      : tipo === "pautas" ? await iaPautas(clienteId!, mes!, pedido)
      : await iaPost(tarefaId!, tipo, pedido);
    setCarregando(false);
    if (!r.ok) return setErro(r.erro);
    setRes({ texto: r.texto, provedor: r.provedor, ids: r.ids });
    if (alvo) {
      const campo = raiz.current?.closest("form")?.querySelector(`[name="${alvo}"]`) as HTMLTextAreaElement | HTMLInputElement | null;
      if (campo) { campo.value = r.texto; campo.dispatchEvent(new Event("input", { bubbles: true })); campo.focus(); }
    }
  }
  const usarTema = (t: string) => {
    const campo = raiz.current?.closest("form")?.querySelector(`[name="titulo"]`) as HTMLInputElement | null;
    if (campo) { campo.value = t; campo.focus(); }
  };
  const copiar = async () => { await navigator.clipboard.writeText(res?.texto || ""); setCopiado(true); setTimeout(() => setCopiado(false), 1500); };

  return (
    <div className="ia" ref={raiz}>
      {!aberto ? (
        <button type="button" className="ia-botao" onClick={() => setAberto(true)}><Sparkles size={14} />{rotulo || ROTULO[tipo]}</button>
      ) : (
        <div className="ia-painel">
          <div className="ia-linha">
            <input value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder="Instrução opcional (ex.: tom mais divertido, falar da matrícula)" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); gerar(); } }} />
            <button type="button" className="ia-botao" onClick={gerar} disabled={carregando}>{carregando ? <><RotateCw size={14} className="gira" />Gerando...</> : <><Sparkles size={14} />{res ? "Gerar de novo" : "Gerar"}</>}</button>
          </div>
          {erro && <p className="erro" style={{ margin: 0 }}>{erro}</p>}
          {res && alvo && <span className="apagado" style={{ fontSize: 12 }}>A Lilás escreveu no campo ({res.provedor}). Revise antes de salvar.</span>}
          {res && !alvo && tipo === "tema" && (
            <div className="ia-temas">{res.texto.split("\n").map((l) => l.replace(/^\s*[\d\-•*.)]+\s*/, "").trim()).filter(Boolean).map((t) => <button type="button" key={t} onClick={() => usarTema(t)}>{t}</button>)}</div>
          )}
          {res && !alvo && tipo !== "tema" && tipo !== "pautas" && (
            <>
              <p className="ia-texto">{res.texto}</p>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="btn sec sm" onClick={copiar}>{copiado ? <><Check size={14} />Copiado</> : <><Copy size={14} />Copiar</>}</button>
                {tipo === "lead" && telefone && <a className="btn zap sm" target="_blank" href={`https://wa.me/${telefone.replace(/\D/g, "").replace(/^(?!55)/, "55")}?text=${encodeURIComponent(res.texto)}`}><MessageCircle size={14} />Abrir no WhatsApp</a>}
                {tipo === "analise" && <span className="apagado" style={{ fontSize: 12 }}>A Lilás salvou na retrospectiva do cliente ({res.provedor}).</span>}
              </div>
            </>
          )}
          {res && tipo === "pautas" && (
            <PautasForm ids={res.ids || []} texto={res.texto} clienteId={clienteId!} mes={mes!} provedor={res.provedor} />
          )}
        </div>
      )}
    </div>
  );
}

function PautasForm({ ids, texto, clienteId, mes, provedor }: { ids: string[]; texto: string; clienteId: string; mes: string; provedor: string }) {
  // o <form> do cronograma não pode ficar aninhado: este fica fora dos posts
  return (
    <form action={aplicarPautas} className="stack" style={{ gap: 8 }}>
      <input type="hidden" name="ids" value={JSON.stringify(ids)} /><input type="hidden" name="cliente_id" value={clienteId} /><input type="hidden" name="mes" value={mes} />
      <span className="apagado" style={{ fontSize: 12 }}>A Lilás sugeriu um tema para cada post sem tema, na ordem das datas. Edite o que quiser.</span>
      <textarea name="temas" rows={Math.min(14, ids.length + 1)} defaultValue={texto} />
      <button className="btn sm" style={{ alignSelf: "flex-start" }}>Usar estes temas nos posts</button>
    </form>
  );
}
