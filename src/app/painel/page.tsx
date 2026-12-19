import { db } from "@/lib/db";
import { baseUrl, brl, dataBR, hojeISO, horaBR, limitesMes, mesAtual, waLink, FINALIZADAS, etapaNome } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import AtivarNotificacoes from "@/components/Notificacoes";
import Avisos from "@/components/Avisos";
import { requireAdmin } from "@/lib/session";
import Avatar from "@/components/Avatar";
import { corCliente } from "@/lib/format";
import { Hourglass, Eye, AlertTriangle, Wallet, ChevronLeft, ChevronRight, Film, Image as Foto, GalleryHorizontal, Smartphone, CalendarClock, Video, ChevronDown } from "lucide-react";
import { decidirRenovacao, registrarContato } from "./actions-gestao";

export default async function MinhaSemana({ searchParams }: { searchParams: Promise<{ dia?: string; ver?: string }> }) {
  const sp = await searchParams;
  const eu = await requireAdmin();
  const d = db();
  const hoje = hojeISO();
  const em7 = new Date(Date.now() + 7 * 864e5).toISOString();
  const { ini, prox } = limitesMes(mesAtual());
  const base = await baseUrl();

  const [{ data: tarefas }, { data: comps }, { data: cobr }, { data: editores }, { count: ativos }] = await Promise.all([
    d.from("tarefas").select("id,titulo,etapa,prazo,editor_id,token_aprovacao,cliente:clientes(id,nome,whatsapp,cor,logo_url),marca:marcas(nome)").not("etapa", "in", `(${FINALIZADAS.join(",")})`),
    d.from("compromissos").select("*,cliente:clientes(nome),marca:marcas(nome)").gte("inicio", new Date().toISOString().slice(0, 10)).lte("inicio", em7).order("inicio"),
    d.from("cobrancas").select("valor,status").gte("competencia", ini).lt("competencia", prox),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("clientes").select("id", { count: "exact", head: true }).eq("status", "ativo"),
  ]);

  // Faixa da semana: segunda a domingo da semana atual
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia || "") ? sp.dia! : hoje;
  const base0 = new Date(ref + "T12:00:00Z");
  const seg = new Date(base0); seg.setUTCDate(base0.getUTCDate() - ((base0.getUTCDay() + 6) % 7));
  const diasSemana = Array.from({ length: 7 }, (_, i) => { const x = new Date(seg); x.setUTCDate(seg.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  const [{ data: posts }, { data: compsSemana }, { data: progs }, { data: cliAtivos }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente:clientes(id,nome,cor,logo_url)").gte("data_publicacao", diasSemana[0]).lte("data_publicacao", diasSemana[6]),
    d.from("compromissos").select("id,titulo,tipo,inicio,cliente:clientes(id,nome,cor,logo_url)").gte("inicio", diasSemana[0]).lte("inicio", diasSemana[6] + "T23:59:59"),
    d.from("publicacoes").select("id,tipo,status,agendado_para,tarefa_id,cliente:clientes(id,nome,cor,logo_url)").neq("status", "cancelado").gte("agendado_para", `${diasSemana[0]}T03:00:00Z`).lte("agendado_para", `${diasSemana[6]}T23:59:59-03:00`),
    d.from("clientes").select("id,nome,cor,logo_url,whatsapp").in("status", ["ativo", "onboarding"]),
  ]);
  const em30d = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: proximas }, { data: progsFut }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente_id").or(`etapa.eq.aprovacao,and(data_publicacao.gte.${hoje},data_publicacao.lte.${em30d})`),
    d.from("publicacoes").select("id,tarefa_id,cliente_id,agendado_para,status").eq("status", "pendente").gte("agendado_para", new Date().toISOString()),
  ]);
  const mudaSemana = (n: number) => { const x = new Date(ref + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n * 7); return x.toISOString().slice(0, 10); };
  const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

  const em30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: vencendo }, { data: leadsAbertos }] = await Promise.all([
    d.from("contratos").select("id,titulo,fim,renovacao,cliente:clientes(id,nome,status)").in("status", ["ativo", "assinado"]).lte("fim", em30).order("fim"),
    d.from("leads").select("id,nome,empresa,atualizado_em").not("etapa", "in", "(ganho,perdido)").lt("atualizado_em", new Date(Date.now() - 14 * 864e5).toISOString()).order("atualizado_em").limit(8),
  ]);
  const contratosAlerta = (vencendo || []).filter((c: any) => c.renovacao !== "renovar" && c.cliente?.status !== "encerrado");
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
      <div className="titulo">
        <div>
          <p className="data">{ref === hoje ? dataBR(hoje, { weekday: "long", day: "numeric", month: "long" }) : `Semana de ${dataBR(diasSemana[0], { day: "2-digit", month: "2-digit" })} a ${dataBR(diasSemana[6], { day: "2-digit", month: "2-digit", year: "numeric" })}`}</p>
          <h1>Minha semana</h1>
        </div>
        <div className="row">
          <a className="icone-btn" href={`/painel?dia=${mudaSemana(-1)}`} title="Semana anterior" aria-label="Semana anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}><input type="date" name="dia" defaultValue={ref} style={{ width: 160 }} /><button className="btn sec sm">Ver</button></form>
          <a className="icone-btn" href={`/painel?dia=${mudaSemana(1)}`} title="Próxima semana" aria-label="Próxima semana"><ChevronRight /></a>
          {ref !== hoje && <a className="btn sec sm" href="/painel">Hoje</a>}
        </div>
      </div>

      <section className="semana" aria-label="Posts e compromissos da semana">
        {diasSemana.map((dia) => {
          const ps = (posts || []).filter((t: any) => t.data_publicacao === dia);
          const cs = (compsSemana || []).filter((c: any) => diaDe(c.inicio) === dia);
          return (
            <div key={dia} className={`dia ${dia === hoje ? "hoje" : ""}`}>
              <div className="cab"><span>{dataBR(dia, { weekday: "short" }).replace(".", "")}</span><b>{dia.slice(8, 10)}</b></div>
              {cs.map((c: any) => (
                <a key={c.id} href="/painel/agenda" className="ev grav" title={`${c.titulo} · ${c.cliente?.nome || ""}`}>{horaBR(c.inicio)} {c.tipo === "gravacao" ? "Gravação" : c.tipo === "call" ? "Call" : "Reunião"} · {c.cliente?.nome}</a>
              ))}
              {ps.slice(0, 5).map((t: any) => (
                <a key={t.id} href={`/painel/tarefas/${t.id}`} className="ev" style={{ opacity: t.etapa === "publicado" ? 0.55 : 1, ["--c" as any]: corCliente(t.cliente) }} title={`${t.titulo} · ${t.cliente?.nome}`}>
                  <Avatar c={t.cliente} size={16} />{t.cliente?.nome}
                </a>
              ))}
              {ps.length > 5 && <span className="muted">+{ps.length - 5} posts</span>}
              {!ps.length && !cs.length && <span className="vazio">Livre</span>}
            </div>
          );
        })}
      </section>

      {(() => {
        const em = (iso: string) => Math.round((new Date(iso + "T12:00:00").getTime() - new Date(hoje + "T12:00:00").getTime()) / 864e5);
        const quando = (n: number) => n < 0 ? `atrasado ${-n}d` : n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;
        const linhas = (cliAtivos || []).map((c: any) => {
          const ts2 = (proximas || []).filter((t: any) => t.cliente_id === c.id);
          const aguardando = ts2.filter((t: any) => t.etapa === "aprovacao").sort((a: any, b: any) => (a.data_publicacao || "9").localeCompare(b.data_publicacao || "9"));
          const urg = aguardando.filter((t: any) => t.data_publicacao && em(t.data_publicacao) <= 3);
          const programados = (progsFut || []).filter((p: any) => p.cliente_id === c.id).length;
          const aprovados = ts2.filter((t: any) => t.etapa === "agendado" && t.data_publicacao).length;
          const producao = ts2.filter((t: any) => !["aprovacao", "agendado", "publicado"].includes(t.etapa)).length;
          const prox = ts2.filter((t: any) => t.data_publicacao && t.data_publicacao >= hoje && t.etapa !== "publicado").sort((a: any, b: any) => a.data_publicacao.localeCompare(b.data_publicacao))[0];
          const semana = ts2.filter((t: any) => t.data_publicacao && em(t.data_publicacao) <= 7).length;
          const peso = urg.length * 100 + aguardando.length * 10 + (semana ? 0 : 5);
          return { c, aguardando, urg, programados, aprovados, producao, prox, semana, peso };
        }).sort((a, b) => b.peso - a.peso || a.c.nome.localeCompare(b.c.nome));
        const totAg = linhas.reduce((a, l) => a + l.aguardando.length, 0);
        const urgTot = linhas.reduce((a, l) => a + l.urg.length, 0);
        const link = `${base}/entrar?volta=/app/aprovacoes`;
        return (
          <details className="card agendinha-box">
            <summary className="card-cab"><h2><Hourglass size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Agendinha dos clientes</h2><span className="row" style={{ gap: 8 }}>{urgTot > 0 && <span className="tag erro">{urgTot} urgente{urgTot > 1 ? "s" : ""}</span>}<span className={`tag ${totAg ? "warn" : "ok"}`}>{totAg ? `${totAg} p/ aprovar` : "aprovações em dia"}</span><ChevronDown size={18} className="seta" /></span></summary>
            <div className="agendinha">
              {linhas.map(({ c, aguardando, urg, programados, aprovados, producao, prox, semana }) => {
                const n = aguardando.length;
                const datas = aguardando.filter((t: any) => t.data_publicacao).slice(0, 4).map((t: any) => dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })).join(", ");
                const msg = `Oi! Tem ${n} ${n === 1 ? "post esperando" : "posts esperando"} sua aprovação no app da Rhema 💜${datas ? ` (para ${datas})` : ""}. Aprovando hoje a gente já deixa tudo programado! Entre com seu código: ${link}`;
                return (
                  <div key={c.id} className={`ag-linha ${urg.length ? "urgente" : ""}`}>
                    <a href={`/painel/producao?cliente=${c.id}`} className="cli"><Avatar c={c} size={30} /><b>{c.nome}</b></a>
                    <div className="ag-info">
                      <span className={`tag ${urg.length ? "erro" : n ? "warn" : "ok"}`} title="Esperando aprovação do cliente"><Hourglass size={12} />{n ? `${n} p/ aprovar${urg.length ? ` · ${urg.length} urgente${urg.length > 1 ? "s" : ""}` : ""}` : "aprovações em dia"}</span>
                      {(programados + aprovados) > 0 && <span className="tag" style={{ background: "rgba(45,212,191,.14)", color: "#2dd4bf" }} title="Aprovados e programados"><CalendarClock size={12} />{programados + aprovados} programado{programados + aprovados > 1 ? "s" : ""}</span>}
                      {producao > 0 && <span className="tag brand" title="Em produção"><Film size={12} />{producao} em produção</span>}
                      {prox ? <span className="apagado" style={{ fontSize: 12 }}>próximo post {dataBR(prox.data_publicacao, { day: "2-digit", month: "2-digit" })} ({quando(em(prox.data_publicacao))})</span> : <span className="tag warn">sem post nos próximos 30 dias</span>}
                      {prox && !semana && <span className="tag warn">nada nesta semana</span>}
                    </div>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      {n > 0 && <a className="btn zap sm" target="_blank" href={waLink(c.whatsapp, msg)}>Cobrar</a>}
                      {n > 0 && <CopyButton text={msg} label="Copiar" className="btn sec sm" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })()}

      {(() => {
        const porId = new Map<string, any>();
        for (const c of cliAtivos || []) porId.set(c.id, c);
        for (const x of [...(posts || []), ...(compsSemana || []), ...(progs || [])] as any[]) if (x.cliente?.id) porId.set(x.cliente.id, x.cliente);
        const temAlgo = (id: string) => [...(posts || []), ...(compsSemana || []), ...(progs || [])].some((x: any) => x.cliente?.id === id);
        const clis = [...porId.values()].sort((a, b) => Number(temAlgo(b.id)) - Number(temAlgo(a.id)) || a.nome.localeCompare(b.nome));
        if (!clis.length) return null;
        const icone = (f?: string) => { const x = (f || "").toLowerCase(); return x.includes("carross") ? GalleryHorizontal : x.includes("foto") ? Foto : x.includes("story") ? Smartphone : x.includes("grava") ? Video : Film; };
        const corEtapa: Record<string, string> = { publicado: "#7ee2b8", agendado: "#2dd4bf", aprovacao: "#ffc857", ajuste: "#ff7a9c", revisao: "#e879f9", edicao: "#a78bfa", gravacao: "#ff9f6b", roteiro: "#5ecbff" };
        return (
          <section className="card">
            <div className="card-cab"><h2>Agenda por cliente</h2><span className="legenda"><span><i style={{ background: "#ffc857" }} />esperando aprovação</span><span><i style={{ background: "#2dd4bf" }} />programado</span><span><i style={{ background: "#7ee2b8" }} />publicado</span><span><i style={{ background: "#a78bfa" }} />em produção</span></span></div>
            <div className="tablebox">
              <table className="agenda-cli">
                <thead><tr><th>Cliente</th>{diasSemana.map((dia) => <th key={dia} className={dia === hoje ? "hoje" : ""}>{dataBR(dia, { weekday: "short" }).replace(".", "")} {dia.slice(8, 10)}</th>)}</tr></thead>
                <tbody>
                  {clis.map((c) => (
                    <tr key={c.id}>
                      <td><a href={`/painel/clientes/${c.id}`} className="cli"><Avatar c={c} size={26} /><span>{c.nome}</span></a></td>
                      {diasSemana.map((dia) => {
                        const ps = (posts || []).filter((t: any) => t.cliente?.id === c.id && t.data_publicacao === dia);
                        const cs = (compsSemana || []).filter((x: any) => x.cliente?.id === c.id && diaDe(x.inicio) === dia);
                        const pg = (progs || []).filter((x: any) => x.cliente?.id === c.id && diaDe(x.agendado_para) === dia && !ps.some((t: any) => t.id === x.tarefa_id));
                        return (
                          <td key={dia} className={dia === hoje ? "hoje" : ""}>
                            <div className="celula">
                              {cs.map((x: any) => <a key={x.id} href="/painel/agenda" className="item-ag grav" title={x.titulo}><CalendarClock size={12} />{horaBR(x.inicio)} {x.tipo === "gravacao" ? "Gravação" : "Reunião"}</a>)}
                              {ps.map((t: any) => { const I = icone(t.formato); return <a key={t.id} href={`/painel/tarefas/${t.id}`} className="item-ag" style={{ ["--e" as any]: corEtapa[t.etapa] || "#a78bfa" }} title={`${t.titulo} · ${t.etapa}`}><I size={12} />{t.formato || "Post"}</a>; })}
                              {pg.map((x: any) => <a key={x.id} href="/painel/producao/programados" className="item-ag" style={{ ["--e" as any]: x.status === "publicado" ? "#7ee2b8" : "#2dd4bf" }}><CalendarClock size={12} />{new Date(x.agendado_para).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })} {x.tipo}</a>)}
                              {!cs.length && !ps.length && !pg.length && <span className="apagado" style={{ fontSize: 11 }}>·</span>}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      <div className="kpis">
        <a href="/painel/producao?f=aprovacao" className="kpi ambar"><span className="rot"><Hourglass />Com o cliente</span><span className="big">{aprovacao.length}</span><span className="sub">esperando aprovação</span></a>
        <a href="/painel/producao?f=revisar" className="kpi magenta"><span className="rot"><Eye />Para você revisar</span><span className="big">{revisao.length}</span><span className="sub">edições entregues</span></a>
        <a href="/painel/producao?f=atrasados" className={`kpi ${atrasadas.length ? "rosa" : "menta"}`}><span className="rot"><AlertTriangle />Atrasadas</span><span className="big">{atrasadas.length}</span><span className="sub">{atrasadas.length ? "precisam de atenção" : "tudo em dia"}</span></a>
        <a href="/painel/financeiro?aba=cobrancas" className="kpi ceu"><span className="rot"><Wallet />A receber no mês</span><span className="big">{brl(aReceber)}</span><span className="sub">{ativos || 0} clientes ativos</span></a>
      </div>

      <AtivarNotificacoes compacto />
      <Avisos perfilId={eu.id} limite={6} />

      {(contratosAlerta.length > 0 || (leadsAbertos || []).length > 0) && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
          {contratosAlerta.length > 0 && (
            <section className="card">
              <h2>Contratos para decidir</h2>
              {contratosAlerta.map((c: any) => {
                const venc = c.fim < hoje;
                const dd = Math.abs(Math.round((new Date(c.fim + "T12:00:00").getTime() - new Date(hoje + "T12:00:00").getTime()) / 864e5));
                return (
                  <div key={c.id} className="stack linha-item" style={{ gap: 8, alignItems: "stretch" }}>
                    <div className="row between"><a href={`/painel/clientes/${c.cliente?.id}`}><b>{c.cliente?.nome}</b> · {c.titulo}</a><span className={`tag ${venc ? "erro" : "warn"}`}>{venc ? `Vencido há ${dd} dia(s)` : `Vence em ${dd} dia(s)`}</span></div>
                    <form action={decidirRenovacao} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="btn sm" name="renovacao" value="renovar">Renovar</button>
                      <button className="btn sec sm" name="renovacao" value="finalizar">Finalizado</button>
                      <button className={`btn sec sm`} name="renovacao" value="indefinido">{c.renovacao === "indefinido" ? "Ainda não sei ✓" : "Ainda não sei"}</button>
                    </form>
                  </div>
                );
              })}
            </section>
          )}
          {(leadsAbertos || []).length > 0 && (
            <section className="card">
              <div className="row between"><h2>Leads parados</h2><a href="/painel/crm" className="btn sec sm">Abrir CRM</a></div>
              {leadsAbertos!.map((l) => (
                <div key={l.id} className="linha-item">
                  <span>{l.nome}{l.empresa && l.empresa !== l.nome ? ` · ${l.empresa}` : ""} <span className="tag warn">{Math.floor((Date.now() - new Date(l.atualizado_em).getTime()) / 864e5)} dias</span></span>
                  <form action={registrarContato}><input type="hidden" name="id" value={l.id} /><button className="btn sec sm">Fiz contato</button></form>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        <section className="card">
          <h2>Com você</h2>
          {revisao.length === 0 && <p className="muted">Nada para revisar.</p>}
          {revisao.map((t: any) => (
            <div key={t.id} className="linha-item">
              <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
              <span className="tag brand">Revisar</span>
            </div>
          ))}
        </section>

        <section className="card">
          <h2>Com a equipe</h2>
          {[...porEditor.entries()].map(([id, qtd]) => (
            <div key={id} className="linha-item"><span>{nomeEd(id)}</span><span className="tag">{qtd} em edição</span></div>
          ))}
          {ajustes.length > 0 && <p className="muted">{ajustes.length} peça(s) com ajuste pedido pelo cliente.</p>}
          {atrasadas.slice(0, 6).map((t: any) => (
            <div key={t.id} className="linha-item">
              <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
              <span className="tag erro">{etapaNome(t.etapa)} · prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>
            </div>
          ))}
          {porEditor.size === 0 && atrasadas.length === 0 && <p className="muted">Tudo em dia.</p>}
        </section>


      </div>
    </>
  );
}
