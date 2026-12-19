import { db } from "@/lib/db";
import BotaoIA from "@/components/BotaoIA";
import { brl, waLink, iniciais } from "@/lib/format";
import Confirm from "@/components/Confirm";
import Janela from "@/components/Janela";
import Quadro, { type Card } from "@/components/Quadro";
import { Plus, Target, Handshake, Percent, Timer, MessageCircle, Check, UserPlus } from "lucide-react";
import { salvarLead, converterLead, registrarContato, apagarGestao, moverLeadEtapa } from "../actions-gestao";

const ETAPAS_CRM = [
  { id: "novo", nome: "Novo lead", cor: "#5ecbff" },
  { id: "contato", nome: "Contato feito", cor: "#a78bfa" },
  { id: "reuniao", nome: "Reunião", cor: "#e879f9" },
  { id: "proposta", nome: "Proposta", cor: "#ffc857" },
  { id: "negociacao", nome: "Negociação", cor: "#ff9f6b" },
  { id: "ganho", nome: "Fechado", cor: "#7ee2b8" },
  { id: "perdido", nome: "Perdido", cor: "#8a7aa8" },
] as const;
const PARADO_DIAS = 14;

function CamposLead({ l, vendedores }: { l?: any; vendedores: string[] }) {
  return (
    <>
      <label>Nome<input name="nome" required defaultValue={l?.nome || ""} /></label>
      <label>Empresa<input name="empresa" defaultValue={l?.empresa || ""} /></label>
      <label>WhatsApp<input name="telefone" defaultValue={l?.telefone || ""} /></label>
      <label>Valor (R$)<input name="valor" inputMode="decimal" defaultValue={l?.valor ?? ""} /></label>
      <label>Etapa<select name="etapa" defaultValue={l?.etapa || "novo"}>{ETAPAS_CRM.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
      <label>Vendedor<input name="vendedor" list="vendedores" defaultValue={l?.vendedor || ""} /></label>
      <datalist id="vendedores">{vendedores.map((v) => <option key={v} value={v} />)}</datalist>
      <details className="mais">
        <summary>+ Mais detalhes</summary>
        <div className="form">
          <label>E-mail<input name="email" type="email" defaultValue={l?.email || ""} /></label>
          <label>Modalidade<select name="modalidade" defaultValue={l?.modalidade || "recorrente"}><option value="recorrente">Recorrente</option><option value="avulso">Avulso</option></select></label>
          <label>Origem<input name="origem" defaultValue={l?.origem || ""} placeholder="Anúncio, indicação..." /></label>
          <label>Próximo contato<input type="date" name="proximo_contato" defaultValue={l?.proximo_contato || ""} /></label>
          <label className="wide">Observações<textarea name="observacoes" rows={2} defaultValue={l?.observacoes || ""} /></label>
        </div>
      </details>
    </>
  );
}

export default async function CRM({ searchParams }: { searchParams: Promise<{ vendedor?: string; lead?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const [{ data: todos }, { data: conf }, { count: ativos }, { data: equipe }] = await Promise.all([
    d.from("leads").select("*").order("atualizado_em", { ascending: true }),
    d.from("config").select("meta_clientes").eq("id", 1).single(),
    d.from("clientes").select("id", { count: "exact", head: true }).eq("status", "ativo"),
    d.from("perfis").select("nome,email").eq("ativo", true),
  ]);
  const leads = (todos || []).filter((l) => !sp.vendedor || l.vendedor === sp.vendedor);
  const vendedores = [...new Set([...(todos || []).map((l) => l.vendedor).filter(Boolean), ...(equipe || []).map((e) => e.nome).filter(Boolean)])] as string[];
  const dias = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  const meta = conf?.meta_clientes || 30;
  const ganhos = (todos || []).filter((l) => l.etapa === "ganho").length;
  const fechados = (todos || []).filter((l) => ["ganho", "perdido"].includes(l.etapa)).length;
  const emAberto = (todos || []).filter((l) => !["ganho", "perdido"].includes(l.etapa));
  const parados = emAberto.filter((l) => dias(l.atualizado_em) > PARADO_DIAS).length;
  const aberto = (todos || []).find((l) => l.id === sp.lead);
  const cards: Card[] = leads.map((l) => {
    const parado = !["ganho", "perdido"].includes(l.etapa) && dias(l.atualizado_em) > PARADO_DIAS;
    const cor = ETAPAS_CRM.find((e) => e.id === l.etapa)?.cor || "#c9a6f5";
    return {
      id: l.id, etapa: l.etapa, titulo: l.empresa && l.empresa !== l.nome ? l.empresa : l.nome, href: `/painel/crm?lead=${l.id}${sp.vendedor ? `&vendedor=${encodeURIComponent(sp.vendedor)}` : ""}`,
      topo: l.empresa && l.empresa !== l.nome ? l.nome : undefined, cor, ini: iniciais(l.nome), pessoa: l.vendedor, alerta: parado,
      tags: [Number(l.valor) ? { txt: brl(l.valor) } : null, parado ? { txt: `${dias(l.atualizado_em)}d parado`, cls: "warn" } : null].filter(Boolean) as { txt: string; cls?: string }[],
    };
  });
  const voltaCrm = `/painel/crm${sp.vendedor ? `?vendedor=${encodeURIComponent(sp.vendedor)}` : ""}`;

  return (
    <>
      <div className="titulo">
        <h1>CRM</h1>
        <Janela titulo="Novo lead" botao={<><Plus />Novo lead</>}>
          <form action={salvarLead} className="form">
            <CamposLead vendedores={vendedores} />
            <button className="btn wide">Adicionar</button>
          </form>
        </Janela>
      </div>

      <div className="kpis">
        <div className="kpi menta"><span className="rot"><Target />Meta de clientes</span><span className="big">{ativos || 0}<span className="apagado" style={{ fontSize: 18 }}> / {meta}</span></span><div className="bar"><div style={{ width: `${Math.min(100, ((ativos || 0) / meta) * 100)}%` }} /></div></div>
        <div className="kpi ambar"><span className="rot"><Handshake />Em negociação</span><span className="big">{emAberto.length}</span><span className="sub">{brl(emAberto.reduce((a, l) => a + Number(l.valor || 0), 0))}</span></div>
        <div className="kpi ceu"><span className="rot"><Percent />Conversão</span><span className="big">{fechados ? Math.round((ganhos / fechados) * 100) : 0}%</span><span className="sub">{ganhos} de {fechados}</span></div>
        <div className={`kpi ${parados ? "rosa" : ""}`}><span className="rot"><Timer />Parados +{PARADO_DIAS}d</span><span className="big">{parados}</span></div>
      </div>

      {vendedores.length > 0 && (
        <nav className="chips">
          <a href="/painel/crm" className={`chip sem-av ${!sp.vendedor ? "on" : ""}`}>Todos</a>
          {vendedores.map((v) => <a key={v} href={`/painel/crm?vendedor=${encodeURIComponent(v)}`} className={`chip sem-av ${sp.vendedor === v ? "on" : ""}`}>{v} · {(todos || []).filter((l) => l.vendedor === v && l.etapa === "ganho").length}✓</a>)}
        </nav>
      )}

      <Quadro cards={cards} etapas={ETAPAS_CRM} mover={moverLeadEtapa} />

      {aberto && (
        <Janela titulo={aberto.nome} abrir botao="" className="escondido" aoFechar={voltaCrm}>
          <div className="stack">
            <div className="acoes">
              {aberto.telefone && <a className="icone-btn zap" title="WhatsApp" aria-label="WhatsApp" target="_blank" href={waLink(aberto.telefone, `Oi, ${aberto.nome.split(" ")[0]}! Aqui é da Rhema 💜`)}><MessageCircle /></a>}
              {!["ganho", "perdido"].includes(aberto.etapa) && <form action={registrarContato}><input type="hidden" name="id" value={aberto.id} /><button className="icone-btn" title="Fiz contato hoje" aria-label="Fiz contato hoje"><Check /></button></form>}
              {aberto.etapa === "ganho" && (aberto.cliente_id ? <a className="btn sec sm" href={`/painel/clientes/${aberto.cliente_id}`}>Ver cliente</a> : <form action={converterLead}><input type="hidden" name="id" value={aberto.id} /><button className="btn sm"><UserPlus />Virar cliente</button></form>)}
              <span style={{ flex: 1 }} />
              <form action={apagarGestao}><input type="hidden" name="tabela" value="leads" /><input type="hidden" name="id" value={aberto.id} /><input type="hidden" name="volta" value="/painel/crm" /><input type="hidden" name="ir" value={voltaCrm} /><Confirm msg="Apagar este lead?" /></form>
            </div>
            <BotaoIA tipo="lead" leadId={aberto.id} telefone={aberto.telefone} rotulo="Sugerir mensagem de WhatsApp" />
            <form key={[aberto.etapa, aberto.modalidade, aberto.valor, aberto.origem, aberto.proximo_contato].join("|")} action={salvarLead} className="form">
              <input type="hidden" name="id" value={aberto.id} /><input type="hidden" name="volta" value={voltaCrm} />
              <CamposLead l={aberto} vendedores={vendedores} />
              <button className="btn wide">Salvar</button>
            </form>
          </div>
        </Janela>
      )}
    </>
  );
}
