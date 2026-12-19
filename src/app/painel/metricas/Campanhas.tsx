import { brl } from "@/lib/format";
import { campanhasDoPeriodo, gastoPorDia, melhoresAnuncios, type Campanha } from "@/lib/meta";
import { compacto } from "@/lib/metricas";
import { salvarFechados } from "../actions-metricas";
import { Megaphone, Activity, ThumbsUp, ThumbsDown, Wrench, Handshake } from "lucide-react";

const STATUS: Record<string, [string, string]> = {
  ACTIVE: ["Ativa", "#7ee2b8"], PAUSED: ["Pausada", "#9d84c4"], CAMPAIGN_PAUSED: ["Pausada", "#9d84c4"], ARCHIVED: ["Arquivada", "#6b5a8a"],
  IN_PROCESS: ["Em análise", "#ffc857"], WITH_ISSUES: ["Com problema", "#ff7a9c"], DELETED: ["Apagada", "#6b5a8a"],
};
const pct = (n: number) => `${n.toFixed(n < 10 ? 2 : 1)}%`;
type Nivel = "bom" | "ruim" | "medio" | "";
const COR: Record<Nivel, string | undefined> = { bom: "var(--menta)", ruim: "var(--rosa)", medio: "var(--ambar)", "": undefined };

export default async function Campanhas({ conta, mes, clienteId, todas, vendas, faturamento }: { conta: string; mes: string; clienteId: string; todas: boolean; vendas: number | null; faturamento: number | null }) {
  const [a, m] = mes.split("-").map(Number);
  const fimMes = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  const desde = `${mes}-01`, ate = fimMes < hoje ? fimMes : hoje;
  let camps: Campanha[], dias: { dia: string; gasto: number; resultados: number }[], ads: any[];
  try {
    [camps, dias, ads] = await Promise.all([campanhasDoPeriodo(conta, desde, ate), gastoPorDia(conta, desde, ate), melhoresAnuncios(conta, desde, ate).catch(() => [])]);
  } catch (e: any) {
    return <div className="vazio-box">Não deu para buscar as campanhas no Meta agora: {e.message}</div>;
  }

  // Totais e médias da conta no mês (base para dizer o que está bom ou ruim)
  const gasto = camps.reduce((s, c) => s + c.gasto, 0);
  const resultados = camps.reduce((s, c) => s + c.leads + c.conversas, 0);
  const impressoes = camps.reduce((s, c) => s + c.impressoes, 0);
  const cliques = camps.reduce((s, c) => s + c.cliques, 0);
  const ctrMedio = impressoes ? (cliques / impressoes) * 100 : 0;
  const cpcMedio = cliques ? gasto / cliques : 0;
  const cpmMedio = impressoes ? (gasto / impressoes) * 1000 : 0;
  const cprMedio = resultados ? gasto / resultados : 0;

  const nivelCtr = (c: Campanha): Nivel => (!c.impressoes ? "" : c.ctr < 0.8 ? "ruim" : c.ctr < 1.2 ? "medio" : "bom");
  const relativo = (v: number, media: number, menorMelhor = true): Nivel => (!v || !media ? "" : menorMelhor ? (v > media * 1.3 ? "ruim" : v < media * 0.8 ? "bom" : "") : v < media * 0.7 ? "ruim" : v > media * 1.2 ? "bom" : "");
  const nivelFreq = (f: number): Nivel => (!f ? "" : f > 3.5 ? "ruim" : f > 2.5 ? "medio" : "");
  const nivelCpr = (c: Campanha): Nivel => (c.gasto > 30 && !c.resultados ? "ruim" : ["leads", "conversas"].includes(c.rotuloResultado) ? relativo(c.custoResultado, cprMedio) : "");

  const ativas = camps.filter((c) => c.status === "ACTIVE");
  const visiveis = todas ? camps : ativas;

  // ---------- Análise em tópicos ----------
  const comRes = camps.filter((c) => c.resultados >= 3 && c.gasto > 0 && ["leads", "conversas"].includes(c.rotuloResultado));
  const melhor = [...comRes].sort((x, y) => x.custoResultado - y.custoResultado)[0];
  const pior = comRes.length > 1 ? [...comRes].sort((x, y) => y.custoResultado - x.custoResultado)[0] : null;
  const bom: string[] = [], ruim: string[] = [], ajustar: string[] = [];
  if (melhor) bom.push(`"${melhor.nome}" é a mais eficiente: ${melhor.resultados} ${melhor.rotuloResultado} a ${brl(melhor.custoResultado)} cada${cprMedio ? ` (média da conta: ${brl(cprMedio)})` : ""}.`);
  camps.filter((c) => c.impressoes > 1000 && c.ctr >= 1.5).slice(0, 2).forEach((c) => bom.push(`"${c.nome}" chama atenção: CTR de ${pct(c.ctr)}, acima do bom (1,2%).`));
  if (ads[0]?.resultados) bom.push(`Anúncio campeão: "${ads[0].nome}", com ${ads[0].resultados} resultados a ${brl(ads[0].custo)} cada.`);
  if (ctrMedio >= 1.2) bom.push(`CTR médio da conta em ${pct(ctrMedio)}: os criativos estão gerando clique.`);

  camps.filter((c) => c.status === "ACTIVE" && c.gasto > 30 && !c.resultados).forEach((c) => ruim.push(`"${c.nome}" já gastou ${brl(c.gasto)} sem nenhum resultado.`));
  if (pior && melhor && pior.id !== melhor.id && pior.custoResultado > melhor.custoResultado * 1.5) ruim.push(`"${pior.nome}" está cara: ${brl(pior.custoResultado)} por resultado, ${Math.round((pior.custoResultado / melhor.custoResultado - 1) * 100)}% acima da melhor.`);
  camps.filter((c) => c.impressoes > 2000 && c.ctr < 0.8).forEach((c) => ruim.push(`"${c.nome}" com CTR baixo (${pct(c.ctr)}): pouca gente clica.`));
  camps.filter((c) => c.status === "ACTIVE" && c.frequencia > 3.5).forEach((c) => ruim.push(`"${c.nome}" com frequência ${c.frequencia.toFixed(1)}: o mesmo público está vendo o anúncio vezes demais.`));
  camps.filter((c) => c.cpm && cpmMedio && c.cpm > cpmMedio * 1.4 && c.gasto > 50).forEach((c) => ruim.push(`"${c.nome}" com CPM alto (${brl(c.cpm)}, média ${brl(cpmMedio)}): o público está caro.`));

  if (melhor && pior && pior.id !== melhor.id) ajustar.push(`Passar parte do orçamento de "${pior.nome}" para "${melhor.nome}".`);
  if (camps.some((c) => c.impressoes > 2000 && c.ctr < 0.8)) ajustar.push("Trocar o criativo das campanhas com CTR baixo: gancho nos 3 primeiros segundos, chamada mais clara e testar outro formato.");
  if (camps.some((c) => c.status === "ACTIVE" && c.frequencia > 3.5)) ajustar.push("Renovar criativos ou abrir o público nas campanhas com frequência alta.");
  if (camps.some((c) => c.cpm && cpmMedio && c.cpm > cpmMedio * 1.4 && c.gasto > 50)) ajustar.push("Revisar a segmentação das campanhas com CPM alto: público muito pequeno ou disputado.");
  if (camps.some((c) => c.status === "ACTIVE" && c.gasto > 30 && !c.resultados)) ajustar.push("Pausar ou refazer as campanhas que gastam sem resultado.");
  if (vendas != null && resultados) {
    const taxa = (vendas / resultados) * 100;
    if (taxa < 5) ajustar.push(`Só ${pct(taxa)} dos leads viraram venda: rever atendimento, tempo de resposta e qualificação dos leads.`);
    else bom.push(`${pct(taxa)} dos leads viraram venda.`);
  } else if (resultados) ajustar.push("Lançar quantos fechamentos vieram do tráfego para medir custo por venda e retorno.");
  if (!ajustar.length && camps.length) ajustar.push("Manter o que está rodando e testar um novo criativo na melhor campanha para ganhar escala.");

  const maxDia = Math.max(1, ...dias.map((d) => d.gasto));
  const maxCusto = Math.max(1, ...visiveis.map((c) => c.custoResultado));
  const urlCamp = (t: boolean) => `/painel/metricas?cliente=${clienteId}&mes=${mes}${t ? "&camp=todas" : ""}#anuncios`;

  return (
    <section className="card" id="anuncios">
      <div className="card-cab">
        <h2><Megaphone size={17} style={{ verticalAlign: -3, marginRight: 6 }} />Anúncios no Meta</h2>
        <span className="apagado">{desde.split("-").reverse().join("/")} a {ate.split("-").reverse().join("/")}</span>
      </div>

      <div className="kpis">
        <div className="kpi menta"><span className="rot"><Activity />Ativas agora</span><span className="big">{ativas.length}</span><span className="sub">{camps.length} com movimento no mês</span></div>
        <div className="kpi"><span className="rot">Investido</span><span className="big">{brl(gasto)}</span><span className="sub">{dias.length ? `média ${brl(gasto / dias.length)}/dia` : ""}</span></div>
        <div className="kpi ceu"><span className="rot">Leads e conversas</span><span className="big">{resultados}</span><span className="sub">{resultados ? `${brl(cprMedio)} cada` : "sem resultados"}</span></div>
        <div className={`kpi ${vendas ? "ambar" : ""}`}><span className="rot"><Handshake />Fechados pelo tráfego</span><span className="big">{vendas ?? "—"}</span><span className="sub">{vendas ? `${brl(gasto / vendas)} por venda${faturamento ? ` · retorno ${(faturamento / (gasto || 1)).toFixed(1)}x` : ""}` : "lance abaixo"}</span></div>
      </div>

      <form action={salvarFechados} className="row" style={{ gap: 8, background: "rgba(0,0,0,.2)", padding: 12, borderRadius: 14 }}>
        <input type="hidden" name="cliente_id" value={clienteId} /><input type="hidden" name="mes" value={mes} />
        <Handshake size={18} color="var(--ambar)" />
        <label className="row" style={{ gap: 6, flexDirection: "row", alignItems: "center" }}>Fechados no mês<input name="vendas" inputMode="numeric" defaultValue={vendas ?? ""} style={{ width: 90 }} /></label>
        <label className="row" style={{ gap: 6, flexDirection: "row", alignItems: "center" }}>Valor vendido (R$)<input name="faturamento_cliente" inputMode="decimal" defaultValue={faturamento ?? ""} style={{ width: 140 }} /></label>
        <button className="btn sm">Salvar</button>
        {vendas != null && resultados > 0 && <span className="apagado">taxa de fechamento: {pct((vendas / resultados) * 100)}</span>}
      </form>

      <div className="analise">
        <div className="bom"><b><ThumbsUp size={15} />O que está bom</b>{bom.length ? <ul>{bom.map((t, i) => <li key={i}>{t}</li>)}</ul> : <span className="apagado">Ainda sem destaque positivo neste mês.</span>}</div>
        <div className="ruim"><b><ThumbsDown size={15} />O que está ruim</b>{ruim.length ? <ul>{ruim.map((t, i) => <li key={i}>{t}</li>)}</ul> : <span className="apagado">Nada fora do normal.</span>}</div>
        <div className="ajuste"><b><Wrench size={15} />O que ajustar</b><ul>{ajustar.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
      </div>

      <div className="card-cab">
        <nav className="subtabs">
          <a href={urlCamp(false)} className={!todas ? "on" : ""}>Ativas <span className="n">{ativas.length}</span></a>
          <a href={urlCamp(true)} className={todas ? "on" : ""}>Todas do mês <span className="n">{camps.length}</span></a>
        </nav>
        <span className="legenda"><span><i style={{ background: "var(--menta)" }} />melhor que a média</span><span><i style={{ background: "var(--ambar)" }} />atenção</span><span><i style={{ background: "var(--rosa)" }} />ruim</span></span>
      </div>

      {visiveis.length ? (
        <div className="tablebox">
          <table>
            <thead><tr><th>Campanha</th><th className="num">Investido</th><th className="num">Resultados</th><th>Custo por resultado</th><th className="num">CTR</th><th className="num">CPC</th><th className="num">CPM</th><th className="num">Frequência</th><th className="num">Alcance</th><th className="num">Orçamento</th></tr></thead>
            <tbody>
              {visiveis.map((c) => {
                const [st, cor] = STATUS[c.status] || [c.status, "#9d84c4"];
                const ncpr = nivelCpr(c);
                return (
                  <tr key={c.id}>
                    <td style={{ minWidth: 260 }}><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><span className="camp-status" style={{ background: cor }} title={st} /><span><b>{c.nome}</b><br /><span className="apagado">{st} · {c.objetivo}</span></span></span></td>
                    <td className="num">{brl(c.gasto)}</td>
                    <td className="num"><b>{c.resultados || "—"}</b>{c.resultados ? <><br /><span className="apagado">{c.rotuloResultado}</span></> : null}</td>
                    <td style={{ minWidth: 140 }}>
                      {c.custoResultado ? (
                        <span className="stack" style={{ gap: 4 }}>
                          <b style={{ color: COR[ncpr] }}>{brl(c.custoResultado)}</b>
                          <span className="bar" style={{ height: 6 }}><span style={{ display: "block", height: "100%", width: `${(c.custoResultado / maxCusto) * 100}%`, background: COR[ncpr] || "var(--lavanda)", borderRadius: 99 }} /></span>
                        </span>
                      ) : <span style={{ color: COR[ncpr] }}>{ncpr === "ruim" ? "sem resultado" : "—"}</span>}
                    </td>
                    <td className="num"><b style={{ color: COR[nivelCtr(c)] }}>{c.impressoes ? pct(c.ctr) : "—"}</b></td>
                    <td className="num"><b style={{ color: COR[relativo(c.cpc, cpcMedio)] }}>{c.cpc ? brl(c.cpc) : "—"}</b></td>
                    <td className="num"><b style={{ color: COR[relativo(c.cpm, cpmMedio)] }}>{c.cpm ? brl(c.cpm) : "—"}</b></td>
                    <td className="num"><b style={{ color: COR[nivelFreq(c.frequencia)] }}>{c.frequencia ? c.frequencia.toFixed(1) : "—"}</b></td>
                    <td className="num">{c.alcance ? compacto(c.alcance) : "—"}</td>
                    <td className="num">{c.orcamento ? `${brl(c.orcamento)}${c.tipoOrcamento === "dia" ? "/dia" : ""}` : "—"}</td>
                  </tr>
                );
              })}
              <tr>
                <td className="apagado">Média da conta</td><td className="num apagado">{brl(gasto)}</td><td className="num apagado">{resultados}</td><td className="apagado">{cprMedio ? brl(cprMedio) : "—"}</td>
                <td className="num apagado">{ctrMedio ? pct(ctrMedio) : "—"}</td><td className="num apagado">{cpcMedio ? brl(cpcMedio) : "—"}</td><td className="num apagado">{cpmMedio ? brl(cpmMedio) : "—"}</td><td /><td /><td />
              </tr>
            </tbody>
          </table>
        </div>
      ) : <div className="vazio-box">{todas ? "Nenhuma campanha com movimento neste mês." : <>Nenhuma campanha ativa agora. <a href={urlCamp(true)}>Ver todas do mês</a></>}</div>}

      {dias.length > 1 && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="row between"><h3>Investimento por dia</h3><span className="apagado">maior dia: {brl(maxDia)}</span></div>
          <div className="dias">{dias.map((d) => <div key={d.dia} className={d.gasto ? "" : "sem"} style={{ height: `${Math.max(2, (d.gasto / maxDia) * 100)}%` }} title={`${d.dia.split("-").reverse().join("/")}: ${brl(d.gasto)} · ${d.resultados} resultados`} />)}</div>
          <div className="row between apagado"><span>{dias[0].dia.slice(8)}/{dias[0].dia.slice(5, 7)}</span><span>{dias[dias.length - 1].dia.slice(8)}/{dias[dias.length - 1].dia.slice(5, 7)}</span></div>
        </div>
      )}
    </section>
  );
}
