import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { brl, mesAtual, nomeMes, corCliente } from "@/lib/format";
import { calc, compacto, mesesAte, variacao, type M } from "@/lib/metricas";
import { Linha, Funil, Delta, rotMes } from "@/components/Graficos";
import Retrospectiva from "@/components/Retrospectiva";

export default async function Resultados({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const c = await requireCliente();
  const sp = await searchParams;
  const { data: linhas } = await db().from("metricas").select("*").eq("cliente_id", c.id).order("competencia", { ascending: false }).limit(12);
  const ultimas = (linhas || []) as M[];
  const agora = mesAtual(); const [ya, ym] = agora.split("-").map(Number);
  const mesAnterior = new Date(Date.UTC(ya, ym - 2, 1)).toISOString().slice(0, 7);
  const mes = sp.mes || mesAnterior;
  const meses = mesesAte(mes, 6);
  const doMes = (m: string) => ultimas.find((l) => l.competencia.startsWith(m));
  const anterior = meses[4];
  const atual = doMes(mes);
  const a = calc(atual), b = calc(doMes(anterior));
  const cor = corCliente(c as any);
  const serie = (k: "seguidores" | "alcance") => meses.map((m) => ({ rot: rotMes(m), v: calc(doMes(m))?.[k] || null }));

  return (
    <>
      <div>
        <p className="muted">Métricas e retrospectiva</p>
        <h1>{nomeMes(mes)}</h1>
      </div>
      {(

        <nav className="chips">
          {[...new Set([mesAnterior, ...ultimas.map((l) => l.competencia.slice(0, 7))])].filter((m) => m < agora || m === agora).sort().reverse().slice(0, 6).map((m) => <a key={m} href={`/app/resultados?mes=${m}`} className={`chip sem-av ${m === mes ? "on" : ""}`}>{nomeMes(m)}</a>)}
        </nav>
      )}
      {mes >= "2027-01" && <Retrospectiva cliente={c} mes={mes} />}
      {!a ? <p className="muted">Os números de alcance e seguidores entram assim que o relatório do mês for fechado.</p> : (
        <>
          {atual?.destaque && <div className="banner"><b>Destaque do mês</b><span>{atual.destaque}</span></div>}
          <div className="kpis" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="kpi" style={{ ["--k" as any]: cor }}><span className="rot">Seguidores</span><span className="big">{compacto(a.seguidores)}</span><span className="sub"><Delta p={variacao(a.seguidores, b?.seguidores)} /></span></div>
            <div className="kpi ceu"><span className="rot">Alcance</span><span className="big">{compacto(a.alcance)}</span><span className="sub"><Delta p={variacao(a.alcance, b?.alcance)} /></span></div>
            <div className="kpi magenta"><span className="rot">Engajamento</span><span className="big">{a.engajamento ? `${a.engajamento.toFixed(1)}%` : "—"}</span></div>
            <div className="kpi menta"><span className="rot">Leads</span><span className="big">{a.leads || "—"}</span><span className="sub">{a.cpl ? `${brl(a.cpl)} por lead` : ""}</span></div>
          </div>
          <section className="card"><h2>Seguidores</h2><Linha pontos={serie("seguidores")} cor={cor} altura={170} /></section>
          <section className="card"><h2>Pessoas alcançadas</h2><Linha pontos={serie("alcance")} cor="#5ecbff" altura={170} /></section>
          {(a.invest > 0 || a.leads > 0) && (
            <section className="card">
              <h2>Anúncios</h2>
              <p className="muted">{brl(a.invest)} investidos em {nomeMes(mes)}</p>
              <Funil etapas={[{ nome: "Pessoas alcançadas", v: a.alcance, cor: "#5ecbff" }, { nome: "Cliques", v: a.cliques, cor: "#a78bfa" }, { nome: "Leads e conversas", v: a.leads, cor: "#7ee2b8" }, ...(a.vendas ? [{ nome: "Vendas", v: a.vendas, cor: "#ffc857" }] : [])]} />
            </section>
          )}
        </>
      )}
    </>
  );
}
