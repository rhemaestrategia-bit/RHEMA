import { db } from "@/lib/db";
import BotaoIA from "@/components/BotaoIA";
import { CampoMes, CampoData } from "@/components/Campos";
import { brl, mesAtual, nomeMes, corCliente, waLink } from "@/lib/format";
import { calc, CAMPOS, compacto, mesesAte, variacao, type M } from "@/lib/metricas";
import Avatar from "@/components/Avatar";
import Seletor from "@/components/Seletor";
import Campanhas from "./Campanhas";
import Instagram from "./Instagram";
import TikTok from "./TikTok";
import Publico from "./Publico";
import { importarRelatorioTexto } from "../actions-metricas";
import { ClipboardPaste } from "lucide-react";
import Janela from "@/components/Janela";
import CopyButton from "@/components/CopyButton";
import { Linha, Barras, Funil, Delta, rotMes } from "@/components/Graficos";
import { Users, Eye, Heart, Megaphone, Target, Coins, PencilLine } from "lucide-react";
import { salvarMetricas } from "../actions-metricas";

const META = "#5ecbff", GOOGLE = "#ffc857";

export default async function Metricas({ searchParams }: { searchParams: Promise<{ cliente?: string; mes?: string; camp?: string; csv?: string; importados?: string; ignorados?: string; rel?: string; achados?: string; tt?: string; ttf?: string }> }) {
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const meses = mesesAte(mes, 6);
  const d = db();
  const [{ data: clientes }, { data: linhas }, { data: posts }] = await Promise.all([
    d.from("clientes").select("id,nome,cor,logo_url,whatsapp,tipo,meta_ad_account,instagram_id,tiktok_usuario").neq("status", "encerrado").order("nome"),
    d.from("metricas").select("*").gte("competencia", `${meses[0]}-01`).lte("competencia", `${mes}-01`),
    d.from("tarefas").select("cliente_id,data_publicacao").eq("etapa", "publicado").gte("data_publicacao", `${meses[0]}-01`),
  ]);
  const doMes = (cid: string, m: string) => (linhas || []).find((l: any) => l.cliente_id === cid && l.competencia.startsWith(m)) as M | undefined;
  const anterior = meses[meses.length - 2];
  const cli = (clientes || []).find((c) => c.id === sp.cliente);
  const url = (o: Record<string, string | undefined>) => `/painel/metricas?${new URLSearchParams(Object.entries({ cliente: sp.cliente, mes, ...o }).filter(([, v]) => v) as [string, string][])}`;

  const cabecalho = (
    <>
      <div className="titulo">
        <div><p className="data">{nomeMes(mes)}</p><h1>Métricas</h1></div>
        <form className="row">
          {sp.cliente && <input type="hidden" name="cliente" value={sp.cliente} />}
          <CampoMes name="mes" valor={mes} rotulo="Período" />
          <button className="btn sec">Atualizar</button>
          <a className="btn sec" href={`/api/meta/sincronizar?mes=${mes}&volta=${encodeURIComponent(url({}))}`} title="Puxa investimento, alcance, cliques e leads das contas de anúncio ligadas">Atualizar do Meta</a>
        </form>
      </div>
      <div><Seletor clientes={clientes || []} atual={sp.cliente} href={(id) => url({ cliente: id })} rotuloTodos="Visão da agência" /></div>
    </>
  );

  /* ---------- Visão da agência ---------- */
  if (!cli) {
    const porCliente = (clientes || []).map((c) => ({ c, a: calc(doMes(c.id, mes)), b: calc(doMes(c.id, anterior)) }));
    const soma = (k: "invest" | "leads" | "alcance" | "meta" | "google", m: string) => (clientes || []).reduce((a, c) => a + (calc(doMes(c.id, m))?.[k] || 0), 0);
    const invest = soma("invest", mes), leads = soma("leads", mes), alcance = soma("alcance", mes);
    const comNumeros = porCliente.filter((x) => x.a);
    const semNumeros = porCliente.filter((x) => !x.a && x.c.tipo !== "parceira");
    return (
      <>
        {cabecalho}
        <div className="kpis">
          <div className="kpi"><span className="rot"><Coins />Investimento gerenciado</span><span className="big">{brl(invest)}</span><span className="sub"><Delta p={variacao(invest, soma("invest", anterior))} /> vs {rotMes(anterior)}</span></div>
          <div className="kpi menta"><span className="rot"><Target />Leads gerados</span><span className="big">{compacto(leads)}</span><span className="sub"><Delta p={variacao(leads, soma("leads", anterior))} /> vs {rotMes(anterior)}</span></div>
          <div className="kpi ambar"><span className="rot"><Megaphone />Custo por lead médio</span><span className="big">{leads ? brl(invest / leads) : "—"}</span><span className="sub">Meta + Google</span></div>
          <div className="kpi ceu"><span className="rot"><Eye />Pessoas alcançadas</span><span className="big">{compacto(alcance)}</span><span className="sub"><Delta p={variacao(alcance, soma("alcance", anterior))} /> vs {rotMes(anterior)}</span></div>
        </div>

        <div className="duas">
          <section className="card">
            <div className="card-cab"><h2>Investimento em anúncios</h2><span className="apagado">últimos 6 meses</span></div>
            <Barras meses={meses} series={[{ nome: "Meta Ads", cor: META, v: meses.map((m) => soma("meta", m)) }, { nome: "Google Ads", cor: GOOGLE, v: meses.map((m) => soma("google", m)) }]} formato={(n) => `R$ ${compacto(n)}`} />
          </section>
          <section className="card">
            <div className="card-cab"><h2>Leads gerados</h2><span className="apagado">todos os clientes</span></div>
            <Linha pontos={meses.map((m) => ({ rot: rotMes(m), v: soma("leads", m) || null }))} cor="#7ee2b8" />
          </section>
        </div>

        <section className="card">
          <div className="card-cab"><h2>Clientes em {nomeMes(mes)}</h2><span className="apagado">toque no cliente para ver o relatório</span></div>
          {comNumeros.length ? (
            <div className="tablebox">
              <table>
                <thead><tr><th>Cliente</th><th className="num">Seguidores</th><th className="num">Alcance</th><th className="num">Engajamento</th><th className="num">Investimento</th><th className="num">Leads</th><th className="num">Custo por lead</th></tr></thead>
                <tbody>
                  {comNumeros.map(({ c, a, b }) => (
                    <tr key={c.id}>
                      <td><a href={url({ cliente: c.id })} className="cli"><Avatar c={c} size={28} /><span>{c.nome}</span></a></td>
                      <td className="num">{compacto(a!.seguidores)} <Delta p={variacao(a!.seguidores, b?.seguidores)} /></td>
                      <td className="num">{compacto(a!.alcance)}</td>
                      <td className="num">{a!.engajamento ? `${a!.engajamento.toFixed(1)}%` : "—"}</td>
                      <td className="num">{a!.invest ? brl(a!.invest) : "—"}</td>
                      <td className="num">{a!.leads || "—"} <Delta p={variacao(a!.leads, b?.leads)} /></td>
                      <td className="num">{a!.cpl ? brl(a!.cpl) : "—"} <Delta p={variacao(a!.cpl, b?.cpl)} inverso /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="vazio-box">Nenhum número lançado em {nomeMes(mes)}. Escolha um cliente acima e toque em "Lançar números".</div>}
          {semNumeros.length > 0 && (
            <div className="row" style={{ gap: 6 }}>
              <span className="apagado">Faltam lançar:</span>
              {semNumeros.map(({ c }) => <a key={c.id} href={url({ cliente: c.id })} className="chip" style={{ ["--c" as any]: corCliente(c) }}><Avatar c={c} size={22} />{c.nome}</a>)}
            </div>
          )}
        </section>
      </>
    );
  }

  /* ---------- Relatório do cliente ---------- */
  const atual = doMes(cli.id, mes);
  const a = calc(atual), b = calc(doMes(cli.id, anterior));
  const serie = (k: keyof NonNullable<ReturnType<typeof calc>>) => meses.map((m) => ({ rot: rotMes(m), v: (calc(doMes(cli.id, m))?.[k] as number) || null }));
  const publicados = (posts || []).filter((p) => p.cliente_id === cli.id && p.data_publicacao?.startsWith(mes)).length;
  const cor = corCliente(cli);
  const resumo = a ? [
    `📊 Resultados de ${nomeMes(mes)} · ${cli.nome}`,
    a.seguidores ? `👥 Seguidores: ${compacto(a.seguidores)}${b?.seguidores ? ` (${a.seguidores - b.seguidores >= 0 ? "+" : ""}${compacto(a.seguidores - b.seguidores)})` : ""}` : "",
    a.alcance ? `👀 Pessoas alcançadas: ${compacto(a.alcance)}` : "",
    a.engajamento ? `💜 Engajamento: ${a.engajamento.toFixed(1)}%` : "",
    publicados ? `🎬 Conteúdos publicados: ${publicados}` : "",
    a.invest ? `📣 Investimento em anúncios: ${brl(a.invest)}` : "",
    a.leads ? `🎯 Leads: ${a.leads}${a.cpl ? ` · custo por lead ${brl(a.cpl)}` : ""}` : "",
    atual?.destaque ? `\n⭐ ${atual.destaque}` : "",
    `\nRelatório completo no seu app da Rhema.`,
  ].filter(Boolean).join("\n") : "";

  return (
    <>
      {cabecalho}
      <div className="card-cab">
        <div className="cli" style={{ gap: 14 }}><Avatar c={cli} size={52} /><div><h2 style={{ fontSize: 22 }}>{cli.nome}</h2><span className="apagado">Relatório de {nomeMes(mes)}{atual ? "" : " · sem números ainda"}</span></div></div>
        <div className="row">
          {resumo && <CopyButton text={resumo} label="Copiar resumo" />}
          {resumo && <a className="btn zap" target="_blank" href={waLink(cli.whatsapp, resumo)}>Enviar no WhatsApp</a>}
          <Janela titulo="Colar relatório do Instagram" className="btn sec" botao={<><ClipboardPaste />Colar relatório</>}>
            <form action={importarRelatorioTexto} className="stack">
              <input type="hidden" name="cliente_id" value={cli.id} /><input type="hidden" name="mes" value={mes} />
              <p className="muted">Cole o texto do relatório (visualizações, visitas ao perfil, seguidores, público, formatos). Os números entram em {nomeMes(mes)}.</p>
              <textarea name="texto" rows={12} required placeholder={"Visualizações totais: 76.296\nVisualizadores: 14.817\nVisitas ao perfil: 712\nNovos seguidores: +102\n..."} />
              <button className="btn">Ler e salvar</button>
            </form>
          </Janela>
          <Janela titulo={`Números de ${nomeMes(mes)}`} className={atual ? "btn sec" : "btn"} botao={<><PencilLine />{atual ? "Editar números" : "Lançar números"}</>}>
            <form action={salvarMetricas} className="stack">
              <input type="hidden" name="cliente_id" value={cli.id} /><input type="hidden" name="mes" value={mes} />
              {([["Redes sociais", CAMPOS.organico], ["Meta Ads (Instagram e Facebook)", CAMPOS.meta], ["Google Ads", CAMPOS.google], ["Resultado do negócio", CAMPOS.negocio]] as const).map(([nome, campos]) => (
                <fieldset key={nome} style={{ border: 0, padding: 0, margin: 0 }}>
                  <h3 style={{ marginBottom: 10 }}>{nome}</h3>
                  <div className="form">{campos.map(([k, rot]) => <label key={k}>{rot}<input name={k} inputMode="decimal" defaultValue={atual?.[k] ?? ""} /></label>)}</div>
                </fieldset>
              ))}
              <label>Destaque do mês (aparece para o cliente)<textarea name="destaque" rows={2} defaultValue={atual?.destaque || ""} placeholder="Ex.: o Reels da promoção bateu 40 mil visualizações" /></label>
              <button className="btn">Salvar números</button>
            </form>
          </Janela>
        </div>
      </div>

      {a ? (
        <>
          <div className="kpis">
            <div className="kpi" style={{ ["--k" as any]: cor }}><span className="rot"><Users />Seguidores</span><span className="big">{compacto(a.seguidores)}</span><span className="sub">{atual?.novos_seguidores ? `+${compacto(atual.novos_seguidores)} novos no mês ` : ""}<Delta p={variacao(a.seguidores, b?.seguidores)} /></span></div>
            <div className="kpi ceu"><span className="rot"><Eye />Alcance</span><span className="big">{compacto(a.alcance)}</span><span className="sub"><Delta p={variacao(a.alcance, b?.alcance)} /> vs {rotMes(anterior)}</span></div>
            <div className="kpi magenta"><span className="rot"><Heart />Engajamento</span><span className="big">{a.engajamento ? `${a.engajamento.toFixed(1)}%` : "—"}</span><span className="sub">{compacto(a.interacoes)} interações · {publicados} posts{a.cliquesBio ? ` · ${compacto(a.cliquesBio)} cliques na bio` : ""}</span></div>
            <div className="kpi menta"><span className="rot"><Target />Leads</span><span className="big">{a.leads || "—"}</span><span className="sub"><Delta p={variacao(a.leads, b?.leads)} /> vs {rotMes(anterior)}</span></div>
            <div className="kpi ambar"><span className="rot"><Coins />Custo por lead</span><span className="big">{a.cpl ? brl(a.cpl) : "—"}</span><span className="sub">{a.invest ? `${brl(a.invest)} investidos` : "sem anúncios"} <Delta p={variacao(a.cpl, b?.cpl)} inverso /></span></div>
          </div>

          {atual?.destaque && <div className="banner"><b>Destaque do mês</b><span>{atual.destaque}</span></div>}
          <section className="card">
            <div className="card-cab"><h2>Análise do mês (vai para o cliente)</h2></div>
            {atual?.analise_ia ? <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{atual.analise_ia}</p> : <p className="muted" style={{ margin: 0 }}>A IA escreve um resumo do mês com os números lançados: o que funcionou, o que melhorar e o foco do próximo mês. Aparece na retrospectiva do cliente.</p>}
            <BotaoIA tipo="analise" clienteId={cli.id} mes={mes} rotulo={atual?.analise_ia ? "Reescrever análise" : "Escrever análise do mês"} />
          </section>

          <div className="duas">
            <section className="card"><div className="card-cab"><h2>Seguidores</h2><span className="apagado">6 meses</span></div><Linha pontos={serie("seguidores")} cor={cor} /></section>
            <section className="card"><div className="card-cab"><h2>Alcance</h2><span className="apagado">orgânico + anúncios</span></div><Linha pontos={serie("alcance")} cor="#5ecbff" /></section>
            <section className="card">
              <div className="card-cab"><h2>Investimento em anúncios</h2></div>
              <Barras meses={meses} series={[{ nome: "Meta Ads", cor: META, v: meses.map((m) => calc(doMes(cli.id, m))?.meta || 0) }, { nome: "Google Ads", cor: GOOGLE, v: meses.map((m) => calc(doMes(cli.id, m))?.google || 0) }]} formato={(n) => `R$ ${compacto(n)}`} />
            </section>
            <section className="card">
              <div className="card-cab"><h2>Do anúncio à venda</h2><span className="apagado">{nomeMes(mes)}</span></div>
              {a.invest || a.leads ? (
                <Funil etapas={[
                  { nome: "Pessoas alcançadas", v: a.alcance, cor: "#5ecbff" },
                  { nome: "Cliques", v: a.cliques, cor: "#a78bfa" },
                  { nome: "Leads e conversas", v: a.leads, cor: "#7ee2b8" },
                  ...(a.vendas ? [{ nome: "Vendas", v: a.vendas, cor: "#ffc857" }] : []),
                ]} />
              ) : <div className="vazio-box">Sem anúncios neste mês.</div>}
              {a.roas > 0 && <p className="muted">Para cada R$ 1 investido, voltaram <b style={{ color: "#fff" }}>{brl(a.roas)}</b> em vendas.</p>}
            </section>
          </div>
        </>
      ) : <div className="vazio-box">Nenhum número de {nomeMes(mes)} ainda. Toque em "Lançar números" e preencha só o que tiver. O resto pode ficar em branco.</div>}

      {sp.rel === "ok" && <span className="tag ok" style={{ alignSelf: "flex-start" }}>Relatório lido: {sp.achados} indicadores principais salvos em {nomeMes(mes)}</span>}
      {sp.rel === "nada" && <p className="erro">Não achei números nesse texto. Confira se colou o relatório inteiro.</p>}
      {atual?.relatorio_ig && <Publico r={atual.relatorio_ig} />}
      {cli.instagram_id && <Instagram igId={cli.instagram_id} mes={mes} clienteId={cli.id} csv={{ status: sp.csv, importados: sp.importados, ignorados: sp.ignorados }} />}
      {cli.tiktok_usuario && <TikTok clienteId={cli.id} usuario={cli.tiktok_usuario} mes={mes} atual={atual} anterior={doMes(cli.id, anterior)} volta={`/painel/metricas?cliente=${cli.id}&mes=${mes}`} msg={{ ok: sp.tt, falha: sp.ttf }} />}
      {cli.meta_ad_account ? <Campanhas conta={cli.meta_ad_account} mes={mes} clienteId={cli.id} todas={sp.camp === "todas"} vendas={atual?.vendas ?? null} faturamento={atual?.faturamento_cliente ?? null} /> : <div className="vazio-box">Este cliente não tem conta de anúncio ligada. Ligue em Configurações → Meta para ver as campanhas.</div>}
    </>
  );
}
