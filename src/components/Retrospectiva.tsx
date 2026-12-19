import { db } from "@/lib/db";
import { nomeMes, limitesMes, FINALIZADAS } from "@/lib/format";
import { calc, compacto, variacao } from "@/lib/metricas";
import { Film, Users, Eye, Heart, MousePointerClick, Clapperboard, Sparkles, TrendingUp, TrendingDown } from "lucide-react";

/** Mês anterior em resumo, como uma retrospectiva: o que foi publicado e o que deu de resultado. */
export default async function Retrospectiva({ cliente, mes, compacta }: { cliente: any; mes: string; compacta?: boolean }) {
  const d = db();
  const { ini, prox } = limitesMes(mes);
  const [a, m] = mes.split("-").map(Number);
  const mesAntes = new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
  const [{ data: pubs }, { data: gravs }, { data: mets }] = await Promise.all([
    d.from("tarefas").select("formato,etapa,marca:marcas(nome)").eq("cliente_id", cliente.id).in("etapa", [...FINALIZADAS, "revisao", "aprovacao"]).gte("data_publicacao", ini).lt("data_publicacao", prox),
    d.from("compromissos").select("id").eq("cliente_id", cliente.id).eq("tipo", "gravacao").gte("inicio", `${ini}T03:00:00Z`).lt("inicio", `${prox}T03:00:00Z`),
    d.from("metricas").select("*").eq("cliente_id", cliente.id).in("competencia", [`${mes}-01`, `${mesAntes}-01`]),
  ]);
  const publicados = (pubs || []).filter((t) => FINALIZADAS.includes(t.etapa) || cliente.tipo === "parceira");
  const porFormato = new Map<string, number>();
  for (const t of publicados) { const f = (t.formato || "Conteúdo").replace(" (anúncio)", ""); porFormato.set(f, (porFormato.get(f) || 0) + 1); }
  const porEscola = new Map<string, number>();
  if (cliente.tipo === "parceira") for (const t of publicados as any[]) { const k = t.marca?.nome || cliente.nome; porEscola.set(k, (porEscola.get(k) || 0) + 1); }
  const atual = (mets || []).find((x) => x.competencia.startsWith(mes));
  const antes = (mets || []).find((x) => x.competencia.startsWith(mesAntes));
  const x = calc(atual), y = calc(antes);
  const nome = nomeMes(mes).split(" ")[0];
  const Var = ({ v }: { v: number | null }) => v == null ? null : <span className={`rt-var ${v >= 0 ? "sobe" : "desce"}`}>{v >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(v).toFixed(0)}%</span>;
  const numeros = [
    x?.seguidores ? { I: Users, rot: "Seguidores", v: compacto(x.seguidores), extra: atual?.novos_seguidores ? `+${compacto(atual.novos_seguidores)} novos` : null, d: variacao(x.seguidores, y?.seguidores) } : null,
    x?.alcance ? { I: Eye, rot: "Pessoas alcançadas", v: compacto(x.alcance), d: variacao(x.alcance, y?.alcance) } : null,
    atual?.visualizacoes ? { I: Film, rot: "Visualizações", v: compacto(atual.visualizacoes), d: variacao(atual.visualizacoes, antes?.visualizacoes) } : null,
    x?.interacoes ? { I: Heart, rot: "Interações", v: compacto(x.interacoes), d: variacao(x.interacoes, y?.interacoes) } : null,
    x?.cliquesBio ? { I: MousePointerClick, rot: "Cliques no link da bio", v: compacto(x.cliquesBio), d: variacao(x.cliquesBio, y?.cliquesBio) } : null,
    x?.leads ? { I: Sparkles, rot: "Leads e conversas", v: compacto(x.leads), d: variacao(x.leads, y?.leads) } : null,
  ].filter(Boolean) as any[];

  if (!publicados.length && !numeros.length) return compacta ? null : <div className="vazio-box">A retrospectiva de {nome} aparece aqui quando o mês fechar.</div>;
  return (
    <section className={`rt ${compacta ? "compacta" : ""}`}>
      <div className="rt-topo">
        <span className="rt-sel">Retrospectiva</span>
        <h2>Seu {nome} com a Rhema</h2>
      </div>
      <div className="rt-hero">
        <b>{publicados.length}</b>
        <span>{cliente.tipo === "parceira" ? "vídeos entregues" : "conteúdos publicados"}{gravs?.length ? ` · ${gravs.length} ${gravs.length === 1 ? "gravação" : "gravações"}` : ""}</span>
      </div>
      {porFormato.size > 0 && <div className="rt-chips">{[...porFormato.entries()].sort((p, q) => q[1] - p[1]).map(([f, n]) => <span key={f}><Clapperboard size={12} />{n} {f}</span>)}</div>}
      {!compacta && porEscola.size > 1 && <div className="rt-chips">{[...porEscola.entries()].sort((p, q) => q[1] - p[1]).map(([k, n]) => <span key={k}>{k}: {n}</span>)}</div>}
      {numeros.length > 0 && (
        <div className="rt-grade">
          {(compacta ? numeros.slice(0, 4) : numeros).map((n) => (
            <div key={n.rot}><n.I size={16} /><b>{n.v}</b><span>{n.rot}</span>{n.extra && <em>{n.extra}</em>}<Var v={n.d} /></div>
          ))}
        </div>
      )}
      {atual?.destaque && <p className="rt-destaque"><Sparkles size={14} /> {atual.destaque}</p>}
      {compacta && <a href={`/app/resultados?mes=${mes}`} className="rt-ver">Ver retrospectiva completa →</a>}
    </section>
  );
}
