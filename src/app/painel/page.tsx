import { db } from "@/lib/db";
import { baseUrl, brl, dataBR, hojeISO, horaBR, limitesMes, mesAtual, waLink, FINALIZADAS, etapaNome } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import AtivarNotificacoes from "@/components/Notificacoes";
import Avisos from "@/components/Avisos";
import { requireAdmin } from "@/lib/session";

export default async function MinhaSemana() {
  const eu = await requireAdmin();
  const d = db();
  const hoje = hojeISO();
  const em7 = new Date(Date.now() + 7 * 864e5).toISOString();
  const { ini, prox } = limitesMes(mesAtual());
  const base = await baseUrl();

  const [{ data: tarefas }, { data: comps }, { data: cobr }, { data: editores }, { count: ativos }] = await Promise.all([
    d.from("tarefas").select("id,titulo,etapa,prazo,editor_id,token_aprovacao,cliente:clientes(nome,whatsapp),marca:marcas(nome)").not("etapa", "in", `(${FINALIZADAS.join(",")})`),
    d.from("compromissos").select("*,cliente:clientes(nome),marca:marcas(nome)").gte("inicio", new Date().toISOString().slice(0, 10)).lte("inicio", em7).order("inicio"),
    d.from("cobrancas").select("valor,status").gte("competencia", ini).lt("competencia", prox),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("clientes").select("id", { count: "exact", head: true }).eq("status", "ativo"),
  ]);

  const ts = tarefas || [];
  const aprovacao = ts.filter((t) => t.etapa === "aprovacao");
  const revisao = ts.filter((t) => t.etapa === "revisao");
  const ajustes = ts.filter((t) => t.etapa === "ajuste");
  const atrasadas = ts.filter((t) => t.prazo && t.prazo < hoje && !["aprovacao"].includes(t.etapa));
  const aReceber = (cobr || []).filter((c) => c.status === "aberto").reduce((a, c) => a + Number(c.valor), 0);
  const nomeEd = (id: string) => (editores || []).find((e) => e.id === id)?.nome || (editores || []).find((e) => e.id === id)?.email || "Sem editor";
  const porEditor = new Map<string, number>();
  ts.filter((t) => ["edicao", "ajuste"].includes(t.etapa)).forEach((t) => porEditor.set(t.editor_id || "", (porEditor.get(t.editor_id || "") || 0) + 1));

  return (
    <>
      <div className="row between">
        <div>
          <p className="muted">{dataBR(hoje, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>Minha semana</h1>
        </div>
        <div className="row">
          <a className="btn sec" href="/painel/clientes">+ Cliente</a>
          <a className="btn" href="/painel/producao#nova">+ Nova demanda</a>
        </div>
      </div>

      <AtivarNotificacoes compacto />
      <Avisos perfilId={eu.id} limite={6} />

      <div className="grid">
        <div className="card"><span className="muted">Aguardando aprovação do cliente</span><span className="big">{aprovacao.length}</span></div>
        <div className="card"><span className="muted">Para você revisar</span><span className="big">{revisao.length}</span></div>
        <div className="card"><span className="muted">Entregas atrasadas</span><span className="big" style={{ color: atrasadas.length ? "var(--erro)" : undefined }}>{atrasadas.length}</span></div>
        <div className="card"><span className="muted">A receber no mês</span><span className="big">{brl(aReceber)}</span><span className="muted">{ativos || 0} clientes ativos</span></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        <section className="card">
          <h2>Com você</h2>
          {revisao.length === 0 && <p className="muted">Nada para revisar.</p>}
          {revisao.map((t: any) => (
            <div key={t.id} className="row between">
              <a href={`/painel/tarefas/${t.id}`}>{t.cliente?.nome}{t.marca && t.marca.nome !== t.cliente?.nome ? ` › ${t.marca.nome}` : ""} · {t.titulo}</a>
              <span className="tag brand">Revisar</span>
            </div>
          ))}
        </section>

        <section className="card">
          <h2>Com a equipe</h2>
          {[...porEditor.entries()].map(([id, qtd]) => (
            <div key={id} className="row between"><span>{nomeEd(id)}</span><span className="tag">{qtd} em edição</span></div>
          ))}
          {ajustes.length > 0 && <p className="muted">{ajustes.length} peça(s) com ajuste pedido pelo cliente.</p>}
          {atrasadas.slice(0, 6).map((t: any) => (
            <div key={t.id} className="row between">
              <a href={`/painel/tarefas/${t.id}`}>{t.cliente?.nome} · {t.titulo}</a>
              <span className="tag erro">{etapaNome(t.etapa)} · prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>
            </div>
          ))}
          {porEditor.size === 0 && atrasadas.length === 0 && <p className="muted">Tudo em dia.</p>}
        </section>

        <section className="card">
          <h2>Com o cliente</h2>
          {aprovacao.length === 0 && <p className="muted">Nenhuma aprovação pendente.</p>}
          {aprovacao.map((t: any) => {
            const link = `${base}/aprovar/${t.token_aprovacao}`;
            return (
              <div key={t.id} className="stack" style={{ gap: 6, paddingBottom: 8, borderBottom: "1px solid var(--linha)" }}>
                <a href={`/painel/tarefas/${t.id}`}>{t.cliente?.nome} · {t.titulo}</a>
                <div className="row">
                  <a className="btn zap sm" target="_blank" href={waLink(t.cliente?.whatsapp, `Oi! Lembrete: tem um post esperando sua aprovação 😊 ${link}`)}>Lembrar no WhatsApp</a>
                  <CopyButton text={link} label="Copiar link" className="btn sec sm" />
                </div>
              </div>
            );
          })}
        </section>

        <section className="card">
          <h2>Agenda dos próximos 7 dias</h2>
          {(comps || []).length === 0 && <p className="muted">Nenhum compromisso.</p>}
          {(comps || []).map((c: any) => (
            <div key={c.id} className="row between">
              <span><b>{dataBR(c.inicio, { weekday: "short", day: "2-digit", month: "2-digit" })} {horaBR(c.inicio)}</b> · {c.titulo}<br /><span className="muted">{c.cliente?.nome}{c.marca ? ` › ${c.marca.nome}` : ""}</span></span>
              <span className="tag brand">{c.tipo === "gravacao" ? "Gravação" : c.tipo === "call" ? "Call" : "Reunião"}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
