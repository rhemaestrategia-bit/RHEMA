import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { dataBR, limitesMes, mesAtual, nomeMes } from "@/lib/format";
import { logoRhema } from "@/lib/marca";
import Imprimir from "@/app/cobranca/[id]/Imprimir";
import { ehPodcast } from "@/lib/entregas";

export const dynamic = "force-dynamic";

/** Relatório de entregas no modelo da Rhema: resumo por escola + lista dos vídeos entregues. */
export default async function Relatorio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string; emissao?: string; obs?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const d = db();
  const [{ data: c }, { data: conf }, { data: tarefas }] = await Promise.all([
    d.from("clientes").select("*").eq("id", id).maybeSingle(),
    d.from("config").select("cnpj").eq("id", 1).maybeSingle(),
    d.from("tarefas").select("id,titulo,formato,etapa,prazo,data_publicacao,marca:marcas(nome)").eq("cliente_id", id).in("etapa", ["revisao", "aprovacao", "ajuste", "agendado", "publicado"]).order("titulo"),
  ]);
  if (!c) notFound();
  const logo = await logoRhema().catch(() => null);
  const doMes = (tarefas || []).filter((t: any) => { const r = t.prazo || t.data_publicacao; return r && r >= ini && r < prox; });
  const grupos = new Map<string, any[]>();
  for (const t of doMes as any[]) { const k = t.marca?.nome || c.nome; grupos.set(k, [...(grupos.get(k) || []), t]); }
  const lista = [...grupos.entries()].sort((a, b) => b[1].length - a[1].length);
  const ref = nomeMes(mes).replace(" de ", "/").replace(/^./, (l) => l.toUpperCase());
  const [ay, am] = mes.split("-").map(Number);
  const pagamento = nomeMes(new Date(Date.UTC(ay, am, 1)).toISOString().slice(0, 7)).replace(" de ", "/");
  const emissao = sp.emissao || new Date().toISOString().slice(0, 10);
  const cnpj = conf?.cnpj || "67.632.496/0001-97";

  return (
    <div className="cob-pagina">
      <Imprimir clienteId={id} mes={mes} emissao={emissao} obs={sp.obs} relatorio />
      <article className="cob">
        <header className="cob-topo">
          {logo ? <img src={logo} alt="" /> : <span className="cob-marca">R</span>}
          <div><h1>RHEMA ESTRATÉGIA</h1><p>Relatório de entregas · {ref} · pagamento em {pagamento}</p></div>
        </header>
        <div className="cob-titulo">
          <h2>RELATÓRIO DE ENTREGAS</h2>
          <p><b>Emissão:</b> {dataBR(emissao)}<br /><b>Referência:</b> {ref}<br /><b>Pagamento:</b> {pagamento}</p>
        </div>
        <div className="cob-partes">
          <div><small>DE (PRESTADORA)</small><b>Rhema Estratégia</b><span>CNPJ {cnpj}</span><span>Responsável: Raphaela Barreto Moraes</span></div>
          <div><small>PARA (CLIENTE)</small><b>{c.razao_social || c.nome}</b></div>
        </div>

        <h3>Resumo</h3>
        <table><thead><tr><th>Escola / cliente</th><th className="d">Vídeos entregues</th></tr></thead>
          <tbody>
            {lista.map(([k, ts]) => <tr key={k}><td>{k}</td><td className="d">{ts.length}</td></tr>)}
            <tr className="sub"><td>Total de vídeos</td><td className="d">{doMes.length}</td></tr>
          </tbody></table>

        {sp.obs && <div className="cob-obs"><b>Obs.:</b> {sp.obs}</div>}

        <h3>Vídeos entregues por escola / cliente</h3>
        {lista.map(([k, ts]) => (
          <table key={k} style={{ marginBottom: 14 }}>
            <thead><tr><th>{k.toUpperCase()} ({ts.length})</th><th style={{ width: "30%" }}>Tipo</th></tr></thead>
            <tbody>{ts.map((t: any) => <tr key={t.id}><td>{t.titulo}</td><td>{ehPodcast(t) ? "Episódio completo" : "Reels / corte / chamada"}</td></tr>)}</tbody>
          </table>
        ))}
        {!doMes.length && <p className="cob-resumo">Nenhuma entrega registrada neste mês ainda.</p>}

        <div className="cob-total"><span>TOTAL DE VÍDEOS</span><b>{doMes.length} vídeos</b></div>
        <footer>Rhema Estratégia · CNPJ {cnpj}</footer>
      </article>
    </div>
  );
}
