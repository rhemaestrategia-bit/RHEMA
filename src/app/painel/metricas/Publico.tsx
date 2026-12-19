import { compacto } from "@/lib/metricas";

type Item = { nome: string; pct: number };
const Barras = ({ itens, cor }: { itens: Item[]; cor: string }) => {
  const max = Math.max(1, ...itens.map((i) => i.pct));
  return (
    <div className="stack" style={{ gap: 6 }}>
      {itens.map((i) => (
        <div key={i.nome} className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
          <span className="muted" style={{ width: 110, flex: "none" }}>{i.nome}</span>
          <div className="bar" style={{ flex: 1, height: 10 }}><div style={{ width: `${(i.pct / max) * 100}%`, background: cor }} /></div>
          <b style={{ width: 52, textAlign: "right" }}>{i.pct.toLocaleString("pt-BR")}%</b>
        </div>
      ))}
    </div>
  );
};

/** Público, formatos e alcance vindos do relatório colado. */
export default function Publico({ r }: { r: any }) {
  const p = r?.publico || {};
  const formatos = Object.entries(r?.formatos || {}).filter(([, v]: any) => v.views || v.interacoes) as [string, { views?: number; interacoes?: number }][];
  const maxV = Math.max(1, ...formatos.map(([, v]) => v.views || 0));
  const totalSeg = (r?.views_seguidores || 0) + (r?.views_nao_seguidores || 0);
  return (
    <section className="card" id="publico">
      <div className="card-cab"><h2>Instagram: visão do relatório</h2>{r?.periodo && <span className="apagado">{r.periodo}</span>}</div>
      <div className="kpis">
        <div className="kpi"><span className="rot">Visualizações</span><span className="big">{compacto(r?.visualizacoes || 0)}</span><span className="sub">{r?.var_visualizacoes != null ? `${r.var_visualizacoes > 0 ? "+" : ""}${r.var_visualizacoes}% vs período anterior` : ""}</span></div>
        <div className="kpi ceu"><span className="rot">Contas alcançadas</span><span className="big">{compacto(r?.visualizadores || 0)}</span><span className="sub">{r?.var_visualizadores != null ? `${r.var_visualizadores > 0 ? "+" : ""}${r.var_visualizadores}% vs período anterior` : ""}</span></div>
        <div className="kpi magenta"><span className="rot">Visitas ao perfil</span><span className="big">{compacto(r?.visitas_perfil || 0)}</span><span className="sub">{r?.cliques_bio != null ? `${r.cliques_bio} cliques no link da bio` : ""}</span></div>
        <div className="kpi menta"><span className="rot">Seguidores</span><span className="big">{r?.novos != null ? `+${r.novos}` : "—"}</span><span className="sub">{r?.deixaram != null ? `${r.deixaram} saíram · saldo ${r.novos - r.deixaram >= 0 ? "+" : ""}${(r.novos || 0) - r.deixaram}` : ""}{r?.seguidores ? ` · total ${compacto(r.seguidores)}` : ""}</span></div>
      </div>
      <div className="duas">
        {formatos.length > 0 && (
          <div className="stack" style={{ gap: 10 }}>
            <h3>Visualizações e interações por formato</h3>
            {formatos.map(([nome, v]) => (
              <div key={nome} className="stack" style={{ gap: 4 }}>
                <div className="row between"><span className="muted">{nome}</span><span><b>{compacto(v.views || 0)}</b> <span className="apagado">views · {compacto(v.interacoes || 0)} interações{v.views ? ` · ${(((v.interacoes || 0) / v.views) * 100).toFixed(1)}%` : ""}</span></span></div>
                <div className="bar" style={{ height: 10 }}><div style={{ width: `${((v.views || 0) / maxV) * 100}%`, background: nome === "Reels" ? "#e879f9" : nome === "Stories" ? "#5ecbff" : "#ffc857" }} /></div>
              </div>
            ))}
            {totalSeg > 0 && <p className="muted">{Math.round(((r.views_nao_seguidores || 0) / totalSeg) * 100)}% das visualizações vieram de quem ainda <b style={{ color: "#fff" }}>não segue</b> o perfil.</p>}
          </div>
        )}
        {(p.genero || p.idades) && (
          <div className="stack" style={{ gap: 10 }}>
            <h3>Quem é o público</h3>
            {p.genero && (
              <div className="stack" style={{ gap: 4 }}>
                <div className="empilhada"><i style={{ width: `${p.genero.mulheres || 0}%`, background: "#f472b6" }} /><i style={{ width: `${p.genero.homens || 0}%`, background: "#60a5fa" }} /></div>
                <div className="legenda"><span><i style={{ background: "#f472b6" }} />Mulheres {p.genero.mulheres?.toLocaleString("pt-BR")}%</span><span><i style={{ background: "#60a5fa" }} />Homens {p.genero.homens?.toLocaleString("pt-BR")}%</span></div>
              </div>
            )}
            {p.idades && <Barras itens={p.idades.map((i: Item) => ({ ...i, nome: `${i.nome} anos` }))} cor="#a78bfa" />}
          </div>
        )}
        {(p.paises?.length > 0 || p.cidades?.length > 0) && (
          <div className="stack" style={{ gap: 10 }}>
            <h3>De onde é</h3>
            {p.cidades?.length > 0 && <Barras itens={p.cidades.slice(0, 6)} cor="#7ee2b8" />}
            {p.paises?.length > 0 && <Barras itens={p.paises.slice(0, 5)} cor="#5ecbff" />}
            {p.idiomas?.length > 0 && <span className="apagado">Idiomas: {p.idiomas.slice(0, 3).map((i: Item) => `${i.nome} ${i.pct.toLocaleString("pt-BR")}%`).join(" · ")}</span>}
          </div>
        )}
      </div>
    </section>
  );
}
