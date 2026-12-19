import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { brl, dataBR, limitesMes, mesAtual, nomeMes } from "@/lib/format";
import { logoRhema } from "@/lib/marca";
import Imprimir from "./Imprimir";
import { ehPodcast } from "@/lib/entregas";

export const dynamic = "force-dynamic";

/** Cobrança detalhada no modelo da Rhema: diárias de gravação + edições por tipo + edições por escola. */
export default async function Cobranca({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string; diaria?: string; podcast?: string; video?: string; emissao?: string; obs?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const vDiaria = Number(sp.diaria || 250), vPodcast = Number(sp.podcast || 150), vVideo = Number(sp.video || 89.29);
  const d = db();
  const [{ data: c }, { data: conf }, { data: gravs }, { data: tarefas }] = await Promise.all([
    d.from("clientes").select("*").eq("id", id).maybeSingle(),
    d.from("config").select("*").eq("id", 1).maybeSingle(),
    d.from("compromissos").select("id,titulo,inicio,preco_cliente,marca:marcas(nome)").eq("cliente_id", id).eq("tipo", "gravacao").gte("inicio", `${ini}T03:00:00Z`).lt("inicio", `${prox}T03:00:00Z`).order("inicio"),
    d.from("tarefas").select("id,titulo,formato,etapa,prazo,data_publicacao,marca:marcas(nome)").eq("cliente_id", id).in("etapa", ["revisao", "aprovacao", "ajuste", "agendado", "publicado"]),
  ]);
  if (!c) notFound();
  const logo = await logoRhema().catch(() => null);
  const doMes = (tarefas || []).filter((t: any) => { const ref = t.prazo || t.data_publicacao; return ref && ref >= ini && ref < prox; });
  const eps = doMes.filter(ehPodcast), vids = doMes.filter((t) => !ehPodcast(t));
  const diarias = (gravs || []).map((g: any) => ({ data: g.inicio, desc: `${g.marca?.nome ? `${g.marca.nome} – ` : ""}${String(g.titulo).replace(/^Diária de gravação · /, "")}`, valor: Number(g.preco_cliente || vDiaria) }));
  const totDiarias = diarias.reduce((a, x) => a + x.valor, 0);
  const totEdicao = eps.length * vPodcast + vids.length * vVideo;
  const porEscola = new Map<string, { v: number; e: number }>();
  for (const t of doMes as any[]) { const k = t.marca?.nome || c.nome; const x = porEscola.get(k) || { v: 0, e: 0 }; ehPodcast(t) ? x.e++ : x.v++; porEscola.set(k, x); }
  const escolas = [...porEscola.entries()].map(([nome, x]) => ({ nome, ...x, valor: x.v * vVideo + x.e * vPodcast })).sort((a, b) => b.valor - a.valor);
  const total = totDiarias + totEdicao;
  const emissao = sp.emissao || new Date().toISOString().slice(0, 10);
  const ref = nomeMes(mes).replace(" de ", "/").replace(/^./, (l) => l.toUpperCase());
  const cnpj = conf?.cnpj || "67.632.496/0001-97";
  const [ay, am] = mes.split("-").map(Number);
  const pagamento = nomeMes(new Date(Date.UTC(ay, am, 1)).toISOString().slice(0, 7)).replace(" de ", "/");

  return (
    <div className="cob-pagina">
      <Imprimir clienteId={id} mes={mes} total={total} precos={{ diaria: vDiaria, podcast: vPodcast, video: vVideo }} emissao={emissao} obs={sp.obs} />
      <article className="cob">
        <header className="cob-topo">
          {logo ? <img src={logo} alt="" /> : <span className="cob-marca">R</span>}
          <div><h1>RHEMA ESTRATÉGIA</h1><p>Detalhamento de valores · {ref} · pagamento em {pagamento}</p></div>
        </header>
        <div className="cob-titulo">
          <h2>COBRANÇA</h2>
          <p><b>Emissão:</b> {dataBR(emissao)}<br /><b>Referência:</b> {ref}<br /><b>Pagamento:</b> {pagamento}</p>
        </div>
        <div className="cob-partes">
          <div><small>DE (PRESTADORA)</small><b>Rhema Estratégia</b><span>CNPJ {cnpj}</span><span>Responsável: Raphaela Barreto Moraes</span></div>
          <div><small>PARA (CLIENTE)</small><b>{c.razao_social || c.nome}</b>{c.documento && <span>{c.documento}</span>}</div>
        </div>

        {diarias.length > 0 && <>
          <h3>1. Diárias de gravação</h3>
          <table><thead><tr><th>Data</th><th>Escola / cliente</th><th className="d">Valor</th></tr></thead>
            <tbody>
              {diarias.map((x, i) => <tr key={i}><td>{dataBR(x.data)}</td><td>{x.desc}</td><td className="d">{brl(x.valor)}</td></tr>)}
              <tr className="sub"><td colSpan={2}>Subtotal: {diarias.length} diárias{diarias.every((x) => x.valor === vDiaria) ? ` × ${brl(vDiaria)}` : ""}</td><td className="d">{brl(totDiarias)}</td></tr>
            </tbody></table>
        </>}

        <h3>{diarias.length ? "2." : "1."} Edição de vídeos</h3>
        <table><thead><tr><th>Tipo de edição</th><th className="d">Qtd.</th><th className="d">Valor unit.</th><th className="d">Total</th></tr></thead>
          <tbody>
            {eps.length > 0 && <tr><td>Episódio completo de podcast</td><td className="d">{eps.length}</td><td className="d">{brl(vPodcast)}</td><td className="d"><b>{brl(eps.length * vPodcast)}</b></td></tr>}
            <tr><td>Demais vídeos (reels, cortes, chamadas)</td><td className="d">{vids.length}</td><td className="d">{brl(vVideo)}</td><td className="d"><b>{brl(vids.length * vVideo)}</b></td></tr>
            <tr className="sub"><td>Subtotal edição</td><td className="d">{doMes.length}</td><td /><td className="d">{brl(totEdicao)}</td></tr>
          </tbody></table>

        <h3>{diarias.length ? "3." : "2."} Edição por escola / cliente</h3>
        <table><thead><tr><th>Escola / cliente</th><th className="d">Vídeos</th><th className="d">Episódios</th><th className="d">Valor</th></tr></thead>
          <tbody>
            {escolas.map((e) => <tr key={e.nome}><td>{e.nome}</td><td className="d">{e.v + e.e}</td><td className="d">{e.e}</td><td className="d">{brl(e.valor)}</td></tr>)}
            <tr className="sub"><td>Total</td><td className="d">{doMes.length}</td><td className="d">{eps.length}</td><td className="d">{brl(totEdicao)}</td></tr>
          </tbody></table>

        <div className="cob-total"><span>TOTAL A PAGAR</span><b>{brl(total)}</b></div>
        <p className="cob-resumo">Resumo: {diarias.length ? `diárias ${brl(totDiarias)} + ` : ""}edição {brl(totEdicao)} = {brl(total)}</p>

        {sp.obs && <div className="cob-obs"><b>Obs.:</b> {sp.obs}</div>}
        <div className="cob-pix"><small>DADOS PARA PAGAMENTO</small><span>Chave PIX: {conf?.chave_pix || cnpj}</span><span>Favorecida: {conf?.pix_nome || "Raphaela Barreto Moraes"}</span></div>
        <footer>Rhema Estratégia · CNPJ {cnpj}</footer>
      </article>
    </div>
  );
}
