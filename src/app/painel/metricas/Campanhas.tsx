import { brl } from "@/lib/format";
import { campanhasDoPeriodo, gastoPorDia, melhoresAnuncios } from "@/lib/meta";
import { compacto } from "@/lib/metricas";
import { Megaphone, Trophy, AlertTriangle, Image as Img, Activity } from "lucide-react";

const STATUS: Record<string, [string, string]> = {
  ACTIVE: ["Ativa", "#7ee2b8"], PAUSED: ["Pausada", "#9d84c4"], CAMPAIGN_PAUSED: ["Pausada", "#9d84c4"], ARCHIVED: ["Arquivada", "#6b5a8a"],
  IN_PROCESS: ["Em análise", "#ffc857"], WITH_ISSUES: ["Com problema", "#ff7a9c"], DELETED: ["Apagada", "#6b5a8a"],
};
const pct = (n: number) => `${n.toFixed(n < 10 ? 2 : 1)}%`;

export default async function Campanhas({ conta, mes }: { conta: string; mes: string }) {
  const [a, m] = mes.split("-").map(Number);
  const fimMes = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  const desde = `${mes}-01`, ate = fimMes < hoje ? fimMes : hoje;
  let camps, dias, ads;
  try {
    [camps, dias, ads] = await Promise.all([campanhasDoPeriodo(conta, desde, ate), gastoPorDia(conta, desde, ate), melhoresAnuncios(conta, desde, ate).catch(() => [])]);
  } catch (e: any) {
    return <div className="vazio-box">Não deu para buscar as campanhas no Meta agora: {e.message}</div>;
  }
  const ativas = camps.filter((c) => c.status === "ACTIVE");
  const gasto = camps.reduce((s, c) => s + c.gasto, 0);
  const resultados = camps.reduce((s, c) => s + c.leads + c.conversas, 0);
  const impressoes = camps.reduce((s, c) => s + c.impressoes, 0);
  const cliques = camps.reduce((s, c) => s + c.cliques, 0);
  const comResultado = camps.filter((c) => c.resultados >= 3 && c.gasto > 0 && ["leads", "conversas"].includes(c.rotuloResultado));
  const melhor = [...comResultado].sort((x, y) => x.custoResultado - y.custoResultado)[0];
  const pior = comResultado.length > 1 ? [...comResultado].sort((x, y) => y.custoResultado - x.custoResultado)[0] : null;
  const alertas = [
    ...camps.filter((c) => c.status === "ACTIVE" && c.frequencia > 3.5).map((c) => `${c.nome}: frequência ${c.frequencia.toFixed(1)}, o público está vendo demais. Hora de trocar o criativo ou abrir o público.`),
    ...camps.filter((c) => c.status === "ACTIVE" && c.impressoes > 2000 && c.ctr < 0.7).map((c) => `${c.nome}: CTR de ${pct(c.ctr)}, pouca gente clicando. Revise o criativo ou a chamada.`),
    ...camps.filter((c) => c.status === "ACTIVE" && c.gasto > 50 && !c.resultados).map((c) => `${c.nome}: ${brl(c.gasto)} gastos e nenhum resultado ainda.`),
  ];
  const maxDia = Math.max(1, ...dias.map((d) => d.gasto));
  const maxCusto = Math.max(1, ...camps.map((c) => c.custoResultado));

  return (
    <section className="card">
      <div className="card-cab"><h2><Megaphone size={17} style={{ verticalAlign: -3, marginRight: 6 }} />Campanhas no Meta</h2><span className="apagado">{desde.split("-").reverse().join("/")} a {ate.split("-").reverse().join("/")}</span></div>

      <div className="kpis">
        <div className="kpi menta"><span className="rot"><Activity />Ativas agora</span><span className="big">{ativas.length}</span><span className="sub">{camps.length} com movimento no mês</span></div>
        <div className="kpi"><span className="rot">Investido</span><span className="big">{brl(gasto)}</span><span className="sub">{dias.length ? `média ${brl(gasto / dias.length)}/dia` : ""}</span></div>
        <div className="kpi ceu"><span className="rot">Leads e conversas</span><span className="big">{resultados}</span><span className="sub">{resultados ? `${brl(gasto / resultados)} cada` : "sem resultados"}</span></div>
        <div className="kpi ambar"><span className="rot">CTR médio</span><span className="big">{impressoes ? pct((cliques / impressoes) * 100) : "—"}</span><span className="sub">CPM {impressoes ? brl((gasto / impressoes) * 1000) : "—"}</span></div>
      </div>

      {(melhor || alertas.length > 0) && (
        <div className="destaque-camp">
          {melhor && (
            <div className="bom">
              <b className="row" style={{ gap: 6, color: "var(--menta)" }}><Trophy size={16} />Melhor campanha</b>
              <span><b>{melhor.nome}</b></span>
              <span className="muted">{melhor.resultados} {melhor.rotuloResultado} a {brl(melhor.custoResultado)} cada{pior && pior.id !== melhor.id ? ` · a mais cara, "${pior.nome}", sai a ${brl(pior.custoResultado)} (${Math.round((pior.custoResultado / melhor.custoResultado - 1) * 100)}% a mais)` : ""}</span>
            </div>
          )}
          {alertas.length > 0 && (
            <div className="alerta">
              <b className="row" style={{ gap: 6, color: "var(--ambar)" }}><AlertTriangle size={16} />Precisa de atenção</b>
              {alertas.slice(0, 4).map((t, i) => <span key={i} className="muted">{t}</span>)}
            </div>
          )}
        </div>
      )}

      {camps.length ? (
        <div className="tablebox">
          <table>
            <thead><tr><th>Campanha</th><th>Objetivo</th><th className="num">Orçamento</th><th className="num">Investido</th><th className="num">Resultados</th><th>Custo por resultado</th><th className="num">CTR</th><th className="num">CPC</th><th className="num">CPM</th><th className="num">Frequência</th><th className="num">Alcance</th></tr></thead>
            <tbody>
              {camps.map((c) => {
                const [st, cor] = STATUS[c.status] || [c.status, "#9d84c4"];
                return (
                  <tr key={c.id}>
                    <td style={{ minWidth: 280 }}><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><span className="camp-status" style={{ background: cor }} title={st} /><span><b>{c.nome}</b><br /><span className="apagado">{st}</span></span></span></td>
                    <td><span className="tag">{c.objetivo}</span></td>
                    <td className="num">{c.orcamento ? `${brl(c.orcamento)}${c.tipoOrcamento === "dia" ? "/dia" : ""}` : "—"}</td>
                    <td className="num">{brl(c.gasto)}</td>
                    <td className="num"><b>{c.resultados || "—"}</b>{c.resultados ? <><br /><span className="apagado">{c.rotuloResultado}</span></> : null}</td>
                    <td style={{ minWidth: 150 }}>
                      {c.custoResultado ? (
                        <span className="stack" style={{ gap: 4 }}>
                          <b style={{ color: melhor?.id === c.id ? "var(--menta)" : undefined }}>{brl(c.custoResultado)}</b>
                          <span className="bar" style={{ height: 6 }}><span style={{ display: "block", height: "100%", width: `${(c.custoResultado / maxCusto) * 100}%`, background: melhor?.id === c.id ? "var(--menta)" : "var(--lavanda)", borderRadius: 99 }} /></span>
                        </span>
                      ) : "—"}
                    </td>
                    <td className="num" style={{ color: c.impressoes > 2000 && c.ctr < 0.7 ? "var(--ambar)" : undefined }}>{c.impressoes ? pct(c.ctr) : "—"}</td>
                    <td className="num">{c.cpc ? brl(c.cpc) : "—"}</td>
                    <td className="num">{c.cpm ? brl(c.cpm) : "—"}</td>
                    <td className="num" style={{ color: c.frequencia > 3.5 ? "var(--ambar)" : undefined }}>{c.frequencia ? c.frequencia.toFixed(1) : "—"}</td>
                    <td className="num">{c.alcance ? compacto(c.alcance) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <div className="vazio-box">Nenhuma campanha com movimento neste mês.</div>}

      {dias.length > 1 && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="row between"><h3>Investimento por dia</h3><span className="apagado">maior dia: {brl(maxDia)}</span></div>
          <div className="dias">{dias.map((d) => <div key={d.dia} className={d.gasto ? "" : "sem"} style={{ height: `${Math.max(2, (d.gasto / maxDia) * 100)}%` }} title={`${d.dia.split("-").reverse().join("/")}: ${brl(d.gasto)} · ${d.resultados} resultados`} />)}</div>
          <div className="row between apagado"><span>{dias[0].dia.slice(8)}/{dias[0].dia.slice(5, 7)}</span><span>{dias[dias.length - 1].dia.slice(8)}/{dias[dias.length - 1].dia.slice(5, 7)}</span></div>
        </div>
      )}

      {ads.length > 0 && (
        <div className="stack" style={{ gap: 10 }}>
          <h3>Anúncios que mais deram resultado</h3>
          <div className="anuncios">
            {ads.map((ad: any, i: number) => (
              <div key={ad.id} className="ad">
                <div className="img">{ad.thumb ? <img src={ad.thumb} alt="" /> : <Img />}</div>
                <div className="info">
                  <b>{i === 0 && ad.resultados ? "🏆 " : ""}{ad.nome}</b>
                  <span className="apagado">{ad.campanha}</span>
                  <span>{brl(ad.gasto)} · {ad.resultados ? `${ad.resultados} res. · ${brl(ad.custo)} cada` : `${ad.cliques} cliques`}</span>
                  <span className="apagado">CTR {pct(ad.ctr)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
