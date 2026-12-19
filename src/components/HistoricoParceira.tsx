import { db } from "@/lib/db";
import { brl, nomeMes } from "@/lib/format";
import { ehPodcast } from "@/lib/entregas";
import { Video, Mic, Clapperboard, FileText, Receipt } from "lucide-react";

/** Histórico de entregas de um cliente por demanda: vídeos, episódios, diárias e o que foi cobrado/pago, mês a mês. */
export default async function HistoricoParceira({ clienteId }: { clienteId: string }) {
  const d = db();
  const [{ data: ts }, { data: gs }, { data: cb }] = await Promise.all([
    d.from("tarefas").select("formato,prazo,data_publicacao").eq("cliente_id", clienteId).in("etapa", ["revisao", "aprovacao", "ajuste", "agendado", "publicado"]),
    d.from("compromissos").select("inicio,preco_cliente").eq("cliente_id", clienteId).eq("tipo", "gravacao"),
    d.from("cobrancas").select("competencia,valor,status").eq("cliente_id", clienteId),
  ]);
  const meses = new Map<string, { v: number; e: number; g: number; vg: number; cobrado: number; pago: number }>();
  const pega = (m: string) => { if (!meses.has(m)) meses.set(m, { v: 0, e: 0, g: 0, vg: 0, cobrado: 0, pago: 0 }); return meses.get(m)!; };
  for (const t of ts || []) { const r = (t.prazo || t.data_publicacao || "").slice(0, 7); if (!r) continue; ehPodcast(t) ? pega(r).e++ : pega(r).v++; }
  for (const g of gs || []) { const r = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(g.inicio)).slice(0, 7); const x = pega(r); x.g++; x.vg += Number(g.preco_cliente || 0); }
  for (const c of cb || []) { const x = pega(c.competencia.slice(0, 7)); x.cobrado += Number(c.valor); if (c.status === "pago") x.pago += Number(c.valor); }
  const linhas = [...meses.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  if (!linhas.length) return null;
  const tot = linhas.reduce((a, [, x]) => ({ v: a.v + x.v, e: a.e + x.e, g: a.g + x.g, cobrado: a.cobrado + x.cobrado, pago: a.pago + x.pago }), { v: 0, e: 0, g: 0, cobrado: 0, pago: 0 });
  return (
    <section className="card">
      <div className="card-cab"><h2>Histórico de entregas</h2><span className="apagado">tudo que já fizemos</span></div>
      <div className="kpis" style={{ marginBottom: 0 }}>
        <div className="kpi"><span className="rot"><Video />Vídeos editados</span><span className="big">{tot.v + tot.e}</span><span className="sub">{tot.e} episódio(s) de podcast</span></div>
        <div className="kpi ambar"><span className="rot"><Clapperboard />Diárias de gravação</span><span className="big">{tot.g}</span><span className="sub">desde o início</span></div>
        <div className="kpi menta"><span className="rot"><Receipt />Faturado</span><span className="big">{brl(tot.cobrado)}</span><span className="sub">{brl(tot.pago)} já recebido</span></div>
      </div>
      <div className="tablebox">
        <table>
          <thead><tr><th>Mês</th><th>Vídeos</th><th title="Episódios completos de podcast"><Mic size={14} /></th><th>Diárias</th><th>Cobrado</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            {linhas.map(([m, x]) => (
              <tr key={m}>
                <td><b>{nomeMes(m)}</b></td>
                <td>{x.v + x.e}</td><td>{x.e}</td><td>{x.g}</td>
                <td>{x.cobrado ? brl(x.cobrado) : "—"}</td>
                <td>{x.cobrado ? <span className={`tag ${x.pago >= x.cobrado ? "ok" : "warn"}`}>{x.pago >= x.cobrado ? "Pago" : "Em aberto"}</span> : <span className="tag">A cobrar</span>}</td>
                <td><span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <a className="btn sec sm" href={`/relatorio/${clienteId}?mes=${m}`} target="_blank"><FileText size={14} />Relatório</a>
                  <a className="btn sec sm" href={`/cobranca/${clienteId}?mes=${m}`} target="_blank"><Receipt size={14} />Cobrança</a>
                </span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
