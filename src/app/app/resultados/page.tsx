import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { brl, dataBR, horaBR, hojeISO, mesAtual, nomeMes, corCliente } from "@/lib/format";
import { calc, compacto, mesesAte, variacao, type M } from "@/lib/metricas";
import { gastoPorDia } from "@/lib/meta";
import { Linha, Funil, Delta, rotMes } from "@/components/Graficos";
import Retrospectiva from "@/components/Retrospectiva";
import { Zap, CalendarClock } from "lucide-react";

const PRIMEIRO_MES = "2027-01";

export default async function Resultados({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const c = await requireCliente();
  const sp = await searchParams;
  const { data: linhas } = await db().from("metricas").select("*").eq("cliente_id", c.id).order("competencia", { ascending: false }).limit(14);
  const ultimas = (linhas || []) as M[];
  const agora = mesAtual(); const [ya, ym] = agora.split("-").map(Number);
  const hoje = hojeISO();
  const mesAnterior = new Date(Date.UTC(ya, ym - 2, 1)).toISOString().slice(0, 7);
  // Relatório do mês só aparece depois que o mês fecha (e a partir de jan/2027)
  const fechados = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(ya, ym - 2 - i, 1)).toISOString().slice(0, 7)).filter((m) => m >= PRIMEIRO_MES);
  const mes = sp.mes && fechados.includes(sp.mes) ? sp.mes : fechados[0];
  const proxRelatorioMes = agora < PRIMEIRO_MES ? PRIMEIRO_MES : agora;
  const [py, pm] = proxRelatorioMes.split("-").map(Number);
  const fimMes = new Date(Date.UTC(py, pm, 0)).toISOString().slice(0, 10);
  const faltam = Math.max(0, Math.round((new Date(fimMes + "T12:00:00Z").getTime() - new Date(hoje + "T12:00:00Z").getTime()) / 864e5));
  const doMes = (m: string) => ultimas.find((l) => l.competencia.startsWith(m));

  // Tráfego: atualiza todo dia (mês corrente)
  const mesTrafego = agora < PRIMEIRO_MES ? PRIMEIRO_MES : agora;
  const linhaTraf = doMes(mesTrafego) as any;
  const t = calc(linhaTraf);
  const temTrafego = !!c.meta_ad_account || (t?.invest || 0) > 0;
  let porDia: { dia: string; gasto: number; resultados: number }[] = [];
  if (c.meta_ad_account && mesTrafego <= agora) {
    porDia = await Promise.race([
      gastoPorDia(c.meta_ad_account, `${mesTrafego}-01`, hoje).catch(() => []),
      new Promise<any[]>((r) => setTimeout(() => r([]), 4000)),
    ]);
  }

  const meses = mes ? mesesAte(mes, 6) : [];
  const atual = mes ? doMes(mes) : undefined;
  const a = calc(atual), b = mes ? calc(doMes(meses[4])) : null;
  const cor = corCliente(c as any);
  const serie = (k: "seguidores" | "alcance") => meses.filter((m) => m >= PRIMEIRO_MES).map((m) => ({ rot: rotMes(m), v: calc(doMes(m))?.[k] || null }));

  return (
    <>
      <h1>Métricas</h1>

      {temTrafego && (
        <section className="tr-vivo">
          <div className="row between">
            <span className="tr-selo"><Zap size={13} />Tráfego pago · atualiza todo dia</span>
            {linhaTraf?.atualizado_em && <span className="apagado" style={{ fontSize: 12 }}>{dataBR(linhaTraf.atualizado_em, { day: "2-digit", month: "2-digit" })} às {horaBR(linhaTraf.atualizado_em)}</span>}
          </div>
          <b className="tr-mes">{nomeMes(mesTrafego)}</b>
          <div className="tr-grade">
            <div><span>Investido</span><b>{brl(t?.invest || 0)}</b></div>
            <div><span>Leads e conversas</span><b>{t?.leads || 0}</b></div>
            <div><span>Custo por lead</span><b>{t?.cpl ? brl(t.cpl) : "—"}</b></div>
            <div><span>Cliques</span><b>{compacto(t?.cliques || 0)}</b></div>
          </div>
          {porDia.length > 1 && (() => {
            const max = Math.max(...porDia.map((x) => x.resultados), 1);
            return (
              <div className="tr-barras" aria-label="Leads por dia">
                {porDia.map((x) => <i key={x.dia} title={`${dataBR(x.dia, { day: "2-digit", month: "2-digit" })}: ${x.resultados} leads · ${brl(x.gasto)}`} style={{ height: `${Math.max(4, (x.resultados / max) * 100)}%` }} />)}
              </div>
            );
          })()}
          {!(t?.invest) && <p className="apagado" style={{ margin: 0, fontSize: 13 }}>Os números aparecem aqui assim que as campanhas começarem.</p>}
        </section>
      )}

      <section className="tr-proximo">
        <CalendarClock size={22} />
        <span><b>Relatório de {nomeMes(proxRelatorioMes).split(" ")[0]}</b><small>Seguidores, alcance e o que foi publicado chegam no fim do mês, dia {dataBR(fimMes, { day: "2-digit", month: "2-digit" })}{faltam > 0 ? ` · faltam ${faltam} ${faltam === 1 ? "dia" : "dias"}` : " · hoje"}</small></span>
      </section>

      {fechados.length > 0 && (
        <nav className="chips">
          {fechados.slice(0, 6).map((m) => <a key={m} href={`/app/resultados?mes=${m}`} className={`chip sem-av ${m === mes ? "on" : ""}`}>{nomeMes(m)}</a>)}
        </nav>
      )}
      {mes && <Retrospectiva cliente={c} mes={mes} />}
      {!mes || !a ? null : (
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
