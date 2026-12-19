import { db } from "@/lib/db";
import { CampoMes, CampoData } from "@/components/Campos";
import { metaDoAno, brl, hojeISO, limitesMes, mesAtual, nomeMes, ETAPAS, FINALIZADAS, corCliente, dataBR } from "@/lib/format";
import Avatar from "@/components/Avatar";
import { decidirRenovacao, registrarContato } from "../actions-gestao";
import { Barras } from "@/components/Graficos";
import { ChevronLeft, ChevronRight, TrendingUp, BadgeDollarSign, ArrowDownCircle, PiggyBank, CalendarRange, Users, FileSignature, Repeat, Handshake, AlertTriangle, Wallet, Clapperboard, UserCog } from "lucide-react";

const CRM = [["novo", "Novo", "#5ecbff"], ["contato", "Contato", "#a78bfa"], ["reuniao", "Reunião", "#e879f9"], ["proposta", "Proposta", "#ffc857"], ["negociacao", "Negociação", "#ff9f6b"], ["ganho", "Fechado", "#7ee2b8"], ["perdido", "Perdido", "#8a7aa8"]] as const;
const STATUS = [["ativo", "Ativos", "#7ee2b8"], ["onboarding", "Começando", "#a78bfa"], ["pausado", "Pausados", "#ffc857"], ["encerrado", "Encerrados", "#6b5a8a"]] as const;

function Pilha({ itens, fmt }: { itens: { nome: string; v: number; cor: string; href?: string }[]; fmt?: (n: number) => string }) {
  const tot = itens.reduce((a, x) => a + x.v, 0) || 1;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="empilhada">{itens.filter((x) => x.v).map((x) => <i key={x.nome} style={{ width: `${(x.v / tot) * 100}%`, background: x.cor }} title={`${x.nome}: ${x.v}`} />)}</div>
      <div className="legenda">{itens.map((x) => <a key={x.nome} href={x.href} style={{ color: "inherit" }}><i style={{ background: x.cor }} />{x.nome} <b style={{ color: "#fff" }}>{fmt ? fmt(x.v) : x.v}</b></a>)}</div>
    </div>
  );
}

export default async function VisaoGeral({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : mesAtual();
  const mudaMes = (n: number) => { const [y, m] = mes.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1 + n, 1)); return x.toISOString().slice(0, 7); };
  const { ini, prox } = limitesMes(mes);
  const ano = mes.slice(0, 4);
  const em30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: clientes }, { data: contratos }, { data: leads }, { data: tarefas }, { data: cobr }, { data: perfis }, { data: conf }] = await Promise.all([
    d.from("clientes").select("id,nome,cor,logo_url,status,tipo,valor_mensal"),
    d.from("contratos").select("id,cliente_id,status,inicio,fim,valor,criado_em,titulo,renovacao"),
    d.from("leads").select("id,nome,empresa,etapa,valor,atualizado_em"),
    d.from("tarefas").select("id,titulo,etapa,prazo,editor_id,data_publicacao,aprovado_em,cliente:clientes(id,nome,cor,logo_url)").or(`etapa.neq.publicado,data_publicacao.gte.${ini}`),
    d.from("cobrancas").select("valor,status,vencimento,competencia,pago_em").gte("competencia", `${ano}-01-01`).lte("competencia", `${ano}-12-31`),
    d.from("perfis").select("id,nome,email,papel,capacidade_semanal").eq("ativo", true),
    d.from("config").select("*").eq("id", 1).single(),
  ]);
  const { data: desp } = await d.from("despesas").select("valor,data,pago").gte("data", `${ano}-01-01`).lte("data", `${ano}-12-31`);
  const cs = clientes || [];
  const ativos = cs.filter((c) => c.status === "ativo");
  const mrr = ativos.filter((c) => c.tipo !== "parceira").reduce((a, c) => a + Number(c.valor_mensal || 0), 0);
  const cts = contratos || [];
  const vigentes = cts.filter((c) => ["ativo", "assinado"].includes(c.status));
  const fechadosAno = cts.filter((c) => (c.inicio || c.criado_em || "").startsWith(ano) && c.status !== "cancelado" && c.status !== "rascunho").length;
  const vencendo = vigentes.filter((c) => c.fim && c.fim <= em30 && c.renovacao !== "renovar").sort((a, b) => a.fim.localeCompare(b.fim));
  const semContrato = ativos.filter((c) => !vigentes.some((v) => v.cliente_id === c.id));
  const ls = leads || [];
  const emContato = ls.filter((l) => !["ganho", "perdido"].includes(l.etapa));
  const parados = emContato.filter((l) => l.atualizado_em && l.atualizado_em < new Date(Date.now() - 14 * 864e5).toISOString()).sort((a, b) => a.atualizado_em.localeCompare(b.atualizado_em)).slice(0, 8);
  const ts = tarefas || [];
  const abertas = ts.filter((t) => !FINALIZADAS.includes(t.etapa));
  const atrasadas = abertas.filter((t) => t.prazo && t.prazo < hoje && t.etapa !== "aprovacao");
  const cb = cobr || [];
  const doMes = cb.filter((c) => c.competencia >= ini && c.competencia < prox);
  const vencidas = cb.filter((c) => c.status === "aberto" && c.vencimento && c.vencimento < hoje);
  const meta = conf?.meta_clientes || 30;
  const soma = (xs: any[]) => xs.reduce((a, c) => a + Number(c.valor || 0), 0);
  const mesesAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const cobDoMes = (m: string) => cb.filter((c) => (c.competencia || "").startsWith(m));
  const despDoMes = (m: string) => (desp || []).filter((x) => (x.data || "").startsWith(m));
  const faturadoMes = soma(doMes);
  const recebidoMes = soma(doMes.filter((c) => c.status === "pago"));
  const saidasMes = soma(despDoMes(mes));
  const faturadoAno = soma(cb);
  const recebidoAno = soma(cb.filter((c) => c.status === "pago"));
  const saidasAno = soma(desp || []);
  const mesAnt = mudaMes(-1);
  const faturadoAnt = soma(cb.filter((c) => (c.competencia || "").startsWith(mesAnt)));
  const metaAno = metaDoAno(conf, ano);
  const pctMeta = metaAno ? Math.round((recebidoAno / metaAno) * 100) : 0;
  const mesesRestantes = mes.startsWith(ano) ? 12 - Number(mes.slice(5, 7)) + 1 : 12;
  const faltaMeta = Math.max(0, metaAno - recebidoAno);
  const curto = (v: number) => v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: v >= 100000 ? 0 : 1 })} mil` : brl(v).replace(",00", "");
  const variacao = mesAnt.startsWith(ano) && faturadoAnt ? ((faturadoMes - faturadoAnt) / faturadoAnt) * 100 : null;

  return (
    <>
      <div className="titulo">
        <div><p className="data">{nomeMes(mes)}</p><h1>Visão geral</h1></div>
        <div className="row">
          <a className="icone-btn" href={`/painel/geral?mes=${mudaMes(-1)}`} title="Mês anterior" aria-label="Mês anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}><CampoMes name="mes" valor={mes} rotulo="Período" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={`/painel/geral?mes=${mudaMes(1)}`} title="Próximo mês" aria-label="Próximo mês"><ChevronRight /></a>
          {mes !== mesAtual() && <a className="btn sec sm" href="/painel/geral">Mês atual</a>}
        </div>
      </div>

      <section className="card">
        <div className="card-cab"><h2><TrendingUp size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Faturamento da Rhema</h2><a href="/painel/financeiro" className="apagado">abrir financeiro</a></div>
        <div className="meta-ano">
          <div className="ma-txt">
            <span className="rot"><CalendarRange size={15} />Recebido em {ano}</span>
            <b>{brl(recebidoAno)}</b>
            <small>{metaAno ? `${pctMeta}% da meta de ${brl(metaAno)}` : <>Defina a meta de {ano} em <a href="/painel/config">Configurações</a></>}</small>
          </div>
          {metaAno > 0 && (
            <div className="ma-barra">
              <div className="ma-trilho"><i style={{ width: `${Math.min(100, pctMeta)}%` }} /></div>
              <div className="row between apagado" style={{ fontSize: 12.5 }}>
                <span>{faltaMeta ? `Faltam ${brl(faltaMeta)}${mesesRestantes > 0 ? ` · ${brl(faltaMeta / mesesRestantes)} por mês` : ""}` : `Meta batida 🎉 · ${brl(recebidoAno - metaAno)} acima`}</span>
                <span>{brl(faturadoAno - recebidoAno)} a receber · {brl(saidasAno)} de saídas</span>
              </div>
            </div>
          )}
        </div>
        <div className="kpis quatro" style={{ marginBottom: 0 }}>
          <div className="kpi"><span className="rot"><BadgeDollarSign />Faturado em {nomeMes(mes).split(" ")[0].toLowerCase()}</span><span className="big">{brl(faturadoMes)}</span><span className="sub">{variacao == null ? "cobranças do mês" : `${variacao >= 0 ? "▲" : "▼"} ${Math.abs(variacao).toFixed(0)}% vs mês anterior`}</span></div>
          <div className="kpi menta"><span className="rot"><Wallet />Recebido</span><span className="big">{brl(recebidoMes)}</span><span className="sub">{faturadoMes ? `${Math.round((recebidoMes / faturadoMes) * 100)}% do faturado` : "—"}</span></div>
          <div className="kpi rosa"><span className="rot"><ArrowDownCircle />Saídas</span><span className="big">{brl(saidasMes)}</span><span className="sub">despesas do mês</span></div>
          <div className={`kpi ${recebidoMes - saidasMes >= 0 ? "ceu" : "rosa"}`}><span className="rot"><PiggyBank />Sobrou no mês</span><span className="big">{brl(recebidoMes - saidasMes)}</span><span className="sub">recebido − saídas</span></div>
        </div>
        <Barras meses={mesesAno} formato={curto} series={[
          { nome: "Recebido", cor: "#7ee2b8", v: mesesAno.map((m) => soma(cobDoMes(m).filter((c) => c.status === "pago"))) },
          { nome: "A receber", cor: "#ffc857", v: mesesAno.map((m) => soma(cobDoMes(m).filter((c) => c.status === "aberto"))) },
        ]} />
      </section>

      <div className="kpis">
        <a href="/painel/clientes" className="kpi menta"><span className="rot"><Users />Clientes ativos</span><span className="big">{ativos.length}<span className="apagado" style={{ fontSize: 18 }}> / {meta}</span></span><div className="bar"><div style={{ width: `${Math.min(100, (ativos.length / meta) * 100)}%` }} /></div></a>
        <a href="/painel/clientes" className="kpi"><span className="rot"><FileSignature />Contratos</span><span className="big">{vigentes.length}</span><span className="sub">vigentes · {fechadosAno} fechados em {ano}</span></a>
        <div className="kpi ceu"><span className="rot"><Repeat />Recorrente por mês</span><span className="big">{brl(mrr)}</span><span className="sub">mensalidades dos ativos</span></div>
        <a href="/painel/crm" className="kpi ambar"><span className="rot"><Handshake />Em contato no CRM</span><span className="big">{emContato.length}</span><span className="sub">{brl(emContato.reduce((a, l) => a + Number(l.valor || 0), 0))} em jogo</span></a>
        <a href="/painel/producao?f=atrasados" className={`kpi ${atrasadas.length ? "rosa" : "menta"}`}><span className="rot"><AlertTriangle />Atrasos</span><span className="big">{atrasadas.length}</span><span className="sub">{atrasadas.length ? "peças fora do prazo" : "tudo em dia"}</span></a>
        <a href="/painel/financeiro?aba=cobrancas" className={`kpi ${vencidas.length ? "rosa" : "pessego"}`}><span className="rot"><Wallet />Cobranças vencidas</span><span className="big">{vencidas.length}</span><span className="sub">{brl(vencidas.reduce((a, c) => a + Number(c.valor), 0))}</span></a>
      </div>

      <div className="duas">
        <section className="card">
          <div className="card-cab"><h2>Clientes</h2><span className="apagado">{cs.length} no total</span></div>
          <Pilha itens={STATUS.map(([k, n, cor]) => ({ nome: n, v: cs.filter((c) => c.status === k).length, cor, href: "/painel/clientes" }))} />
          {semContrato.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <span className="apagado">Ativos sem contrato vigente</span>
              <div className="row" style={{ gap: 6 }}>{semContrato.map((c) => <a key={c.id} href={`/painel/clientes/${c.id}?aba=contratos`} className="chip" style={{ ["--c" as any]: corCliente(c) }}><Avatar c={c} size={22} />{c.nome}</a>)}</div>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-cab"><h2>Funil de vendas</h2><a href="/painel/crm" className="apagado">abrir CRM</a></div>
          <div className="stack" style={{ gap: 8 }}>
            {CRM.map(([k, n, cor]) => {
              const v = ls.filter((l) => l.etapa === k).length;
              const max = Math.max(1, ...CRM.map(([kk]) => ls.filter((l) => l.etapa === kk).length));
              return (
                <div key={k} className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                  <span className="muted" style={{ width: 90, flex: "none" }}>{n}</span>
                  <div className="bar" style={{ flex: 1, height: 12 }}><div style={{ width: `${(v / max) * 100}%`, background: cor }} /></div>
                  <b style={{ width: 28, textAlign: "right" }}>{v}</b>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-cab"><h2><Clapperboard size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Produção agora</h2><a href="/painel/producao" className="apagado">abrir quadro</a></div>
          <Pilha itens={ETAPAS.map((e) => ({ nome: e.nome, v: ts.filter((t) => t.etapa === e.id && (e.id !== "publicado" || (t.data_publicacao || "") >= ini)).length, cor: e.cor, href: "/painel/producao" }))} />
          {atrasadas.slice(0, 5).map((t: any) => (
            <a key={t.id} href={`/painel/tarefas/${t.id}`} className="linha-item" style={{ color: "#fff" }}>
              <span className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></span>
              <span className="tag erro">prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>
            </a>
          ))}
        </section>

        <section className="card">
          <div className="card-cab"><h2>Contratos para decidir</h2></div>
          {vencendo.length ? vencendo.map((c) => {
            const cli = cs.find((x) => x.id === c.cliente_id);
            const venc = c.fim < hoje;
            return (
              <div key={c.id} className="stack linha-item" style={{ gap: 8, alignItems: "stretch" }}>
                <div className="row between">
                  <a href={`/painel/clientes/${c.cliente_id}?aba=contratos`} className="cli" style={{ color: "#fff" }}><Avatar c={cli} size={24} /><span>{cli?.nome}</span></a>
                  <span className={`tag ${venc ? "erro" : "warn"}`}>{venc ? "venceu" : "vence"} {dataBR(c.fim, { day: "2-digit", month: "2-digit" })}</span>
                </div>
                <form action={decidirRenovacao} className="row" style={{ gap: 6 }}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="btn sm" name="renovacao" value="renovar">Renovar</button>
                  <button className="btn sec sm" name="renovacao" value="finalizar">Finalizado</button>
                  <button className="btn sec sm" name="renovacao" value="indefinido">{c.renovacao === "indefinido" ? "Ainda não sei ✓" : "Ainda não sei"}</button>
                </form>
              </div>
            );
          }) : <div className="vazio-box">Nenhum contrato vencendo nos próximos 30 dias.</div>}
          <div className="legenda"><span><i style={{ background: "#7ee2b8" }} />Vigentes <b style={{ color: "#fff" }}>{vigentes.length}</b></span><span><i style={{ background: "#ffc857" }} />Vencendo <b style={{ color: "#fff" }}>{vencendo.length}</b></span><span><i style={{ background: "#a78bfa" }} />Rascunhos <b style={{ color: "#fff" }}>{cts.filter((c) => c.status === "rascunho").length}</b></span></div>
        </section>

        <section className="card">
          <div className="card-cab"><h2>Leads parados</h2><a href="/painel/crm" className="apagado">abrir CRM</a></div>
          {parados.length ? parados.map((l) => (
            <div key={l.id} className="linha-item">
              <span>{l.nome}{l.empresa && l.empresa !== l.nome ? ` · ${l.empresa}` : ""} <span className="tag warn">{Math.floor((Date.now() - new Date(l.atualizado_em).getTime()) / 864e5)} dias</span></span>
              <form action={registrarContato}><input type="hidden" name="id" value={l.id} /><button className="btn sec sm">Fiz contato</button></form>
            </div>
          )) : <div className="vazio-box">Nenhum lead parado há mais de 14 dias.</div>}
        </section>

        <section className="card">
          <div className="card-cab"><h2><UserCog size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Equipe</h2><a href="/painel/financeiro?aba=equipe" className="apagado">pagamentos</a></div>
          {(perfis || []).map((p) => {
            const minhas = abertas.filter((t) => t.editor_id === p.id);
            const atr = minhas.filter((t) => t.prazo && t.prazo < hoje && t.etapa !== "aprovacao").length;
            const entregues = ts.filter((t) => t.editor_id === p.id && t.aprovado_em && t.aprovado_em >= ini).length;
            const cap = p.capacidade_semanal || 0;
            return (
              <div key={p.id} className="linha-item">
                <span className="cli"><span className="avatar ini" style={{ width: 28, height: 28, fontSize: 11, ["--c" as any]: "#c9a6f5" }}>{(p.nome || p.email).slice(0, 2).toUpperCase()}</span><span>{p.nome || p.email.split("@")[0]}</span></span>
                <span className="row" style={{ gap: 6 }}>
                  <span className="tag brand" title="Peças com a pessoa agora">{minhas.length}{cap ? `/${cap}` : ""} em mãos</span>
                  {atr > 0 && <span className="tag erro">{atr} atrasada{atr > 1 ? "s" : ""}</span>}
                  <span className="tag ok" title="Aprovadas no mês">{entregues} no mês</span>
                </span>
              </div>
            );
          })}
          {!perfis?.length && <div className="vazio-box">Ninguém na equipe ainda.</div>}
        </section>

        <section className="card">
          <div className="card-cab"><h2>Dinheiro de {nomeMes(mes).split(" ")[0].toLowerCase()}</h2><a href="/painel/financeiro" className="apagado">abrir financeiro</a></div>
          <Pilha itens={[
            { nome: "Recebido", v: doMes.filter((c) => c.status === "pago").reduce((a, c) => a + Number(c.valor), 0), cor: "#7ee2b8" },
            { nome: "A receber", v: doMes.filter((c) => c.status === "aberto" && !(c.vencimento && c.vencimento < hoje)).reduce((a, c) => a + Number(c.valor), 0), cor: "#ffc857" },
            { nome: "Vencido", v: doMes.filter((c) => c.status === "aberto" && c.vencimento && c.vencimento < hoje).reduce((a, c) => a + Number(c.valor), 0), cor: "#ff7a9c" },
          ]} fmt={brl} />
        </section>
      </div>
    </>
  );
}
