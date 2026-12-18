import { db } from "@/lib/db";
import { brl, waLink } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { salvarLead, moverLead, converterLead, registrarContato, apagarGestao } from "../actions-gestao";

const ETAPAS_CRM = [
  { id: "novo", nome: "Novo lead" },
  { id: "contato", nome: "Contato feito" },
  { id: "reuniao", nome: "Reunião marcada" },
  { id: "proposta", nome: "Proposta enviada" },
  { id: "negociacao", nome: "Negociação" },
  { id: "ganho", nome: "Fechado (ganho)" },
  { id: "perdido", nome: "Perdido" },
];
const PARADO_DIAS = 14;

export default async function CRM({ searchParams }: { searchParams: Promise<{ vendedor?: string }> }) {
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
  const falta = Math.max(0, meta - (ativos || 0));
  const mesesAteFim = Math.max(1, 12 - new Date().getMonth());
  const ganhos = (todos || []).filter((l) => l.etapa === "ganho").length;
  const fechados = (todos || []).filter((l) => ["ganho", "perdido"].includes(l.etapa)).length;
  const conversao = fechados ? Math.round((ganhos / fechados) * 100) : 0;
  const emAberto = (todos || []).filter((l) => !["ganho", "perdido"].includes(l.etapa));

  return (
    <>
      <div className="row between">
        <h1>CRM · Funil de vendas</h1>
        <form className="row">
          <select name="vendedor" defaultValue={sp.vendedor || ""} style={{ width: 200 }}>
            <option value="">Todos os vendedores</option>
            {vendedores.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
          <button className="btn sec">Filtrar</button>
        </form>
      </div>

      <div className="grid">
        <div className="card">
          <span className="muted">Meta: {meta} clientes ativos</span>
          <span className="big">{ativos || 0} / {meta}</span>
          <div className="bar"><div style={{ width: `${Math.min(100, ((ativos || 0) / meta) * 100)}%` }} /></div>
          <span className="muted">Faltam {falta} · ~{Math.ceil(falta / mesesAteFim)} por mês</span>
        </div>
        <div className="card"><span className="muted">Em negociação</span><span className="big">{emAberto.length}</span><span className="muted">{brl(emAberto.reduce((a, l) => a + Number(l.valor || 0), 0))} em propostas</span></div>
        <div className="card"><span className="muted">Taxa de conversão</span><span className="big">{conversao}%</span><span className="muted">{ganhos} ganhos de {fechados} decididos</span></div>
        <div className="card"><span className="muted">Leads parados há +{PARADO_DIAS} dias</span><span className="big" style={{ color: emAberto.some((l) => dias(l.atualizado_em) > PARADO_DIAS) ? "var(--warn)" : undefined }}>{emAberto.filter((l) => dias(l.atualizado_em) > PARADO_DIAS).length}</span></div>
      </div>

      {vendedores.length > 0 && (
        <section className="card">
          <h2>Desempenho por vendedor</h2>
          <div className="tablebox">
            <table>
              <thead><tr><th>Vendedor</th><th>Leads</th><th>Em aberto</th><th>Ganhos</th><th>Conversão</th><th>Valor ganho</th></tr></thead>
              <tbody>
                {vendedores.map((v) => {
                  const ls = (todos || []).filter((l) => l.vendedor === v);
                  const g = ls.filter((l) => l.etapa === "ganho");
                  const dec = ls.filter((l) => ["ganho", "perdido"].includes(l.etapa)).length;
                  return <tr key={v}><td><b>{v}</b></td><td>{ls.length}</td><td>{ls.length - dec}</td><td>{g.length}</td><td>{dec ? Math.round((g.length / dec) * 100) : 0}%</td><td>{brl(g.reduce((a, l) => a + Number(l.valor || 0), 0))}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="etapas">
        {ETAPAS_CRM.map((et) => {
          const lista = leads.filter((l) => l.etapa === et.id);
          return (
            <div key={et.id} className="col">
              <h3><span>{et.nome}</span><span className="muted">{lista.length}</span></h3>
              {lista.map((l) => {
                const parado = !["ganho", "perdido"].includes(l.etapa) && dias(l.atualizado_em) > PARADO_DIAS;
                return (
                  <div key={l.id} className={`pcard ${parado ? "late" : ""}`}>
                    <b>{l.nome}</b>
                    {l.empresa && l.empresa !== l.nome && <span className="muted">{l.empresa}</span>}
                    <span>{brl(l.valor)} · {l.modalidade === "avulso" ? "Avulso" : "Recorrente"}</span>
                    {l.vendedor && <span className="muted">👤 {l.vendedor}</span>}
                    {parado && <span className="tag warn">Parado há {dias(l.atualizado_em)} dias</span>}
                    <form action={moverLead} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={l.id} />
                      <select name="etapa" defaultValue={l.etapa}>{ETAPAS_CRM.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
                      <button className="btn sm">Mover</button>
                    </form>
                    <div className="row" style={{ gap: 6 }}>
                      {l.telefone && <a className="btn zap sm" target="_blank" href={waLink(l.telefone, `Oi, ${l.nome.split(" ")[0]}! Aqui é da Rhema 💜`)}>WhatsApp</a>}
                      {!["ganho", "perdido"].includes(l.etapa) && <form action={registrarContato}><input type="hidden" name="id" value={l.id} /><button className="btn sec sm">Fiz contato</button></form>}
                      {l.etapa === "ganho" && (l.cliente_id ? <a className="btn sec sm" href={`/painel/clientes/${l.cliente_id}`}>Ver cliente</a> : <form action={converterLead}><input type="hidden" name="id" value={l.id} /><button className="btn sm">Converter em cliente →</button></form>)}
                    </div>
                    <details>
                      <summary className="muted" style={{ cursor: "pointer" }}>Editar</summary>
                      <form action={salvarLead} className="stack" style={{ gap: 8, marginTop: 8 }}>
                        <input type="hidden" name="id" value={l.id} /><input type="hidden" name="etapa" value={l.etapa} />
                        <input name="nome" defaultValue={l.nome} placeholder="Nome" />
                        <input name="empresa" defaultValue={l.empresa || ""} placeholder="Empresa" />
                        <input name="telefone" defaultValue={l.telefone || ""} placeholder="WhatsApp" />
                        <input name="email" defaultValue={l.email || ""} placeholder="E-mail" />
                        <input name="valor" defaultValue={l.valor ?? ""} placeholder="Valor" inputMode="decimal" />
                        <select name="modalidade" defaultValue={l.modalidade}><option value="recorrente">Recorrente</option><option value="avulso">Avulso</option></select>
                        <input name="vendedor" defaultValue={l.vendedor || ""} placeholder="Vendedor" />
                        <input name="origem" defaultValue={l.origem || ""} placeholder="Origem (anúncio, indicação...)" />
                        <input type="date" name="proximo_contato" defaultValue={l.proximo_contato || ""} />
                        <textarea name="observacoes" rows={2} defaultValue={l.observacoes || ""} placeholder="Observações" />
                        <button className="btn sec sm">Salvar</button>
                      </form>
                      <form action={apagarGestao} style={{ marginTop: 6 }}><input type="hidden" name="tabela" value="leads" /><input type="hidden" name="id" value={l.id} /><input type="hidden" name="volta" value="/painel/crm" /><Confirm label="Apagar lead" /></form>
                    </details>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <section className="card" id="novo">
        <h2>Novo lead</h2>
        <form action={salvarLead} className="form">
          <label>Nome<input name="nome" required /></label>
          <label>Empresa<input name="empresa" /></label>
          <label>WhatsApp<input name="telefone" /></label>
          <label>E-mail<input name="email" type="email" /></label>
          <label>Valor (R$)<input name="valor" inputMode="decimal" /></label>
          <label>Modalidade<select name="modalidade"><option value="recorrente">Recorrente</option><option value="avulso">Avulso</option></select></label>
          <label>Origem<input name="origem" placeholder="Anúncio, indicação, Instagram..." /></label>
          <label>Vendedor<input name="vendedor" list="vendedores" /></label>
          <datalist id="vendedores">{vendedores.map((v) => <option key={v} value={v} />)}</datalist>
          <label>Etapa<select name="etapa">{ETAPAS_CRM.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
          <label>Próximo contato<input type="date" name="proximo_contato" /></label>
          <button className="btn">Adicionar lead</button>
        </form>
      </section>
    </>
  );
}
