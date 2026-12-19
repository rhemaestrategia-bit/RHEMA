import { db } from "@/lib/db";
import { baseUrl, dataBR, hojeISO, limitesMes, mesAtual, nomeMes, waLink, etapaNome } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import AtivarNotificacoes from "@/components/Notificacoes";
import { requireAdmin } from "@/lib/session";
import Avatar from "@/components/Avatar";
import Dobra from "@/components/Dobra";
import { numeracaoDoMes } from "@/lib/numeracao";
import { CampoMes } from "@/components/Campos";
import { ChevronLeft, ChevronRight, ChevronDown, Eye, UserCog, Users, CheckCircle2, Hourglass, Star, Clapperboard } from "lucide-react";

/** Em que mão está a peça. */
const MAO: Record<string, "equipe" | "voce" | "cliente" | "pronto"> = {
  roteiro: "equipe", gravacao: "equipe", edicao: "equipe", ajuste: "equipe",
  revisao: "voce", aprovacao: "cliente", agendado: "pronto", publicado: "pronto",
};
const NOME_MAO = { equipe: "Com a equipe", voce: "Com você", cliente: "Com o cliente", pronto: "Pronto" };

/** NPS = % de notas 9–10 menos % de notas 0–6. */
function nps(notas: number[]) {
  if (!notas.length) return null;
  const p = notas.filter((n) => n >= 9).length, d = notas.filter((n) => n <= 6).length;
  return Math.round(((p - d) / notas.length) * 100);
}

export default async function EntregasClientes({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  await requireAdmin();
  const d = db();
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : mesAtual();
  const { ini, prox } = limitesMes(mes);
  const [y, m] = mes.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const mesAnt = mesDe(-1);
  const base = await baseUrl();

  const [{ data: doMes }, { data: clientes }, { data: avals }, { data: editores }, { data: abertas }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,etapa,prazo,extra,data_publicacao,cliente_id,editor_id,criado_em,marca:marcas(nome)").gte("data_publicacao", ini).lt("data_publicacao", prox),
    d.from("clientes").select("id,nome,cor,logo_url,whatsapp,tipo,status").in("status", ["ativo", "onboarding"]).order("nome"),
    d.from("avaliacoes").select("cliente_id,mes,nota,comentario,criado_em").in("mes", [mes, mesAnt]),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("tarefas").select("id,titulo,etapa,prazo,editor_id,cliente:clientes(id,nome,cor,logo_url)").in("etapa", ["roteiro", "gravacao", "edicao", "ajuste", "revisao"]),
  ]);
  const ts = (doMes || []) as any[];
  const numeros = await numeracaoDoMes(ts as any[]);
  const conta = (lista: any[]) => {
    const r = { equipe: 0, voce: 0, cliente: 0, pronto: 0 };
    lista.forEach((t) => { const k = MAO[t.etapa]; if (k) r[k]++; });
    return r;
  };
  const tot = conta(ts);
  const totPlano = ts.length;

  // NPS: o mês escolhido avalia o mês anterior; mostra o do mês selecionado (avaliações feitas sobre ele)
  const notasMes = (avals || []).filter((a) => a.mes === mes).map((a) => a.nota);
  const notasAnt = (avals || []).filter((a) => a.mes === mesAnt).map((a) => a.nota);
  const npsMes = nps(notasMes), npsAnt = nps(notasAnt);
  const npsVer = npsMes ?? npsAnt; const npsDe = npsMes !== null ? mes : mesAnt; const nResp = npsMes !== null ? notasMes.length : notasAnt.length;
  const avalDe = (cid: string) => (avals || []).filter((a) => a.cliente_id === cid).sort((a, b) => b.mes.localeCompare(a.mes))[0];

  const linhas = (clientes || []).map((c: any) => {
    const lista = ts.filter((t) => t.cliente_id === c.id);
    const k = conta(lista);
    const ord = [...lista].sort((a, b) => (a.data_publicacao || "").localeCompare(b.data_publicacao || "") || Number((numeros.get(a.id) || "0/").split("/")[0]) - Number((numeros.get(b.id) || "0/").split("/")[0]));
    return { c, lista: ord, k, aval: avalDe(c.id) };
  }).filter((l) => l.lista.length || l.aval).sort((a, b) => b.k.cliente - a.k.cliente || a.c.nome.localeCompare(b.c.nome));

  const nomeEd = (id: string) => (editores || []).find((e) => e.id === id)?.nome || (editores || []).find((e) => e.id === id)?.email || "Sem editor";
  const ab = (abertas || []) as any[];
  const revisao = ab.filter((t) => t.etapa === "revisao");
  const atrasadas = ab.filter((t) => t.prazo && t.prazo < hoje && t.etapa !== "revisao");
  const porEditor = new Map<string, number>();
  ab.filter((t) => ["edicao", "ajuste"].includes(t.etapa)).forEach((t) => porEditor.set(t.editor_id || "", (porEditor.get(t.editor_id || "") || 0) + 1));
  const link = `${base}/entrar?volta=/app/aprovacoes`;
  const corNps = (v: number | null) => v === null ? "" : v >= 50 ? "ok" : v >= 0 ? "warn" : "erro";
  const corNota = (n: number) => n >= 9 ? "ok" : n >= 7 ? "warn" : "erro";

  return (
    <>
      <div className="titulo">
        <div>
          <p className="data">{nomeMes(mes)}</p>
          <h1>Entregas dos clientes</h1>
        </div>
        <div className="row">
          <a className="icone-btn" href={`/painel?mes=${mesDe(-1)}`} title="Mês anterior" aria-label="Mês anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}><CampoMes name="mes" valor={mes} rotulo="Mês" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={`/painel?mes=${mesDe(1)}`} title="Próximo mês" aria-label="Próximo mês"><ChevronRight /></a>
          {mes !== mesAtual() && <a className="btn sec sm" href="/painel">Este mês</a>}
        </div>
      </div>

      <section className="en-kpis">
        <div className="en-kpi destaque">
          <span className="apagado"><Clapperboard size={15} /> Posts do mês</span>
          <b>{tot.pronto}<small>/{totPlano}</small></b>
          <div className="barra"><i style={{ width: `${totPlano ? Math.round(tot.pronto / totPlano * 100) : 0}%` }} /></div>
          <span className="apagado" style={{ fontSize: 12 }}>{totPlano ? Math.round(tot.pronto / totPlano * 100) : 0}% prontos</span>
        </div>
        <a href="/painel/producao?f=editar&ver=etapas" className="en-kpi"><span className="apagado"><UserCog size={15} /> Com a equipe</span><b>{tot.equipe}</b><span className="apagado" style={{ fontSize: 12 }}>roteiro, gravação, edição e ajuste</span></a>
        <a href="/painel/producao?f=revisar&ver=etapas" className="en-kpi"><span className="apagado"><Eye size={15} /> Com você</span><b className={tot.voce ? "cor-brand" : ""}>{tot.voce}</b><span className="apagado" style={{ fontSize: 12 }}>para revisar</span></a>
        <div className="en-kpi"><span className="apagado"><Hourglass size={15} /> Com o cliente</span><b className={tot.cliente ? "cor-warn" : ""}>{tot.cliente}</b><span className="apagado" style={{ fontSize: 12 }}>esperando aprovação</span></div>
        <div className="en-kpi"><span className="apagado"><CheckCircle2 size={15} /> Prontos</span><b className="cor-ok">{tot.pronto}</b><span className="apagado" style={{ fontSize: 12 }}>programados ou publicados</span></div>
        <div className="en-kpi"><span className="apagado"><Star size={15} /> NPS</span><b className={`cor-${corNps(npsVer)}`}>{npsVer === null ? "—" : npsVer}</b><span className="apagado" style={{ fontSize: 12 }}>{npsVer === null ? "sem avaliações ainda" : `${nomeMes(npsDe).split(" ")[0]} · ${nResp} resposta${nResp === 1 ? "" : "s"}`}</span></div>
      </section>

      <section className="card">
        <div className="card-cab"><h2>Por cliente</h2><span className="apagado" style={{ fontSize: 13 }}>Clique no cliente para ver os posts</span></div>
        <div className="en-tab">
          <div className="en-cab"><span>Cliente</span><span>Feitos</span><span title="Com a equipe">Equipe</span><span title="Com você">Você</span><span title="Com o cliente">Cliente</span><span>Nota</span><span /></div>
          {linhas.map(({ c, lista, k, aval }) => {
            const n = k.cliente;
            const pct = lista.length ? Math.round(k.pronto / lista.length * 100) : 0;
            const datas = lista.filter((t) => t.etapa === "aprovacao" && t.data_publicacao).slice(0, 4).map((t) => dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })).join(", ");
            const msg = `Oi! Tem ${n} ${n === 1 ? "post esperando" : "posts esperando"} sua aprovação no app da Rhema 💜${datas ? ` (para ${datas})` : ""}. Aprovando hoje a gente já deixa tudo programado! Entre com seu código: ${link}`;
            return (
              <details key={c.id} className="en-cli">
                <summary className="en-linha">
                  <span className="cli"><Avatar c={c} size={28} /><b>{c.nome}</b></span>
                  <span className="en-feitos"><b>{k.pronto}/{lista.length}</b><span className="barra"><i style={{ width: `${pct}%` }} /></span></span>
                  <span className={k.equipe ? "" : "apagado"}>{k.equipe}</span>
                  <span className={k.voce ? "cor-brand" : "apagado"}>{k.voce}</span>
                  <span className={n ? "cor-warn" : "apagado"}>{n}</span>
                  <span>{aval ? <span className={`tag ${corNota(aval.nota)}`} title={aval.comentario || ""}>{aval.nota}</span> : <span className="apagado">—</span>}</span>
                  <span className="row" style={{ gap: 6, flexWrap: "nowrap", justifyContent: "flex-end" }}>
                    {n > 0 && <a className="btn zap sm" target="_blank" href={waLink(c.whatsapp, msg)}>Cobrar</a>}
                    <ChevronDown size={18} className="seta" />
                  </span>
                </summary>
                <div className="ag-corpo">
                  {aval && <p className="en-aval"><span className={`tag ${corNota(aval.nota)}`}>Nota {aval.nota} · {nomeMes(aval.mes).split(" ")[0]}</span> {aval.comentario ? `“${aval.comentario}”` : <span className="apagado">sem comentário</span>}</p>}
                  {lista.map((t) => { const mao = MAO[t.etapa] || "equipe"; return (
                    <a key={t.id} href={`/painel/tarefas/${t.id}`} className="ag-item">
                      <b style={{ width: 52 }}>{t.data_publicacao ? dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" }) : "—"}</b>
                      <span className="ag-tit">{t.titulo}{t.marca?.nome ? <span className="apagado"> · {t.marca.nome}</span> : null}</span>
                      {numeros.get(t.id) && <span className="num-mes">{numeros.get(t.id)}</span>}
                      <span className={`en-mao ${mao}`}>{mao === "equipe" ? etapaNome(t.etapa) : NOME_MAO[mao]}</span>
                    </a>
                  ); })}
                  {!lista.length && <p className="muted">Nenhum post neste mês.</p>}
                  <div className="row" style={{ gap: 6 }}>
                    <a href={`/painel/producao?cliente=${c.id}`} className="btn sec sm">Abrir produção</a>
                    <a href={`/painel/clientes/${c.id}?aba=conteudo`} className="btn sec sm">Cronograma</a>
                    {n > 0 && <CopyButton text={msg} label="Copiar cobrança" className="btn sec sm" />}
                  </div>
                </div>
              </details>
            );
          })}
          {!linhas.length && <p className="muted">Nenhum post neste mês.</p>}
        </div>
      </section>

      <AtivarNotificacoes compacto />

      <Dobra titulo="Com você" icone={<Eye />} resumo={<span className={`tag ${revisao.length ? "brand" : "ok"}`}>{revisao.length ? `${revisao.length} p/ revisar` : "nada"}</span>}>
        {revisao.length === 0 && <p className="muted">Nada para revisar.</p>}
        {revisao.map((t) => (
          <div key={t.id} className="linha-item">
            <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
            <span className="tag brand">Revisar</span>
          </div>
        ))}
      </Dobra>

      <Dobra titulo="Com a equipe" icone={<Users />} resumo={<span className={`tag ${atrasadas.length ? "erro" : "ok"}`}>{atrasadas.length ? `${atrasadas.length} atrasada${atrasadas.length > 1 ? "s" : ""}` : "em dia"}</span>}>
        {[...porEditor.entries()].map(([id, qtd]) => (
          <div key={id} className="linha-item"><span>{nomeEd(id)}</span><span className="tag">{qtd} em edição</span></div>
        ))}
        {atrasadas.slice(0, 8).map((t) => (
          <div key={t.id} className="linha-item">
            <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
            <span className="tag erro">{etapaNome(t.etapa)} · prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>
          </div>
        ))}
        {porEditor.size === 0 && atrasadas.length === 0 && <p className="muted">Tudo em dia.</p>}
      </Dobra>
    </>
  );
}
