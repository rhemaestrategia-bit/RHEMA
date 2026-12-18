import { compacto } from "@/lib/metricas";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const rotMes = (m: string) => MES[Number(m.slice(5, 7)) - 1];

/** Linha com área, para evolução (seguidores, alcance). */
export function Linha({ pontos, cor = "#c9a6f5", altura = 150, formato = compacto }: { pontos: { rot: string; v: number | null }[]; cor?: string; altura?: number; formato?: (n: number) => string }) {
  const W = 600, H = altura, P = 26;
  const vals = pontos.map((p) => p.v).filter((v): v is number => v != null);
  if (vals.length < 1) return <div className="vazio-box">Ainda sem números para mostrar.</div>;
  const min = Math.min(...vals), max = Math.max(...vals);
  const rng = max - min || Math.max(1, max * 0.1);
  const lo = min - rng * 0.15, hi = max + rng * 0.15;
  const x = (i: number) => P + (i * (W - P * 2)) / Math.max(1, pontos.length - 1);
  const y = (v: number) => H - 22 - ((v - lo) / (hi - lo)) * (H - 44);
  const com = pontos.map((p, i) => ({ ...p, i })).filter((p) => p.v != null) as { rot: string; v: number; i: number }[];
  const d = com.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const area = com.length > 1 ? `${d} L${x(com[com.length - 1].i)},${H - 22} L${x(com[0].i)},${H - 22} Z` : "";
  const id = `g${cor.replace("#", "")}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Gráfico de evolução" style={{ display: "block" }}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={cor} stopOpacity=".35" /><stop offset="1" stopColor={cor} stopOpacity="0" /></linearGradient></defs>
      {area && <path d={area} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={cor} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {com.map((p) => (
        <g key={p.i}>
          <circle cx={x(p.i)} cy={y(p.v)} r="4.5" fill="#140726" stroke={cor} strokeWidth="2.5" />
          <text x={x(p.i)} y={y(p.v) - 11} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{formato(p.v)}</text>
        </g>
      ))}
      {pontos.map((p, i) => <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize="12" fill="#9d84c4">{p.rot}</text>)}
    </svg>
  );
}

/** Barras empilhadas por mês (ex.: Meta + Google). */
export function Barras({ meses, series, formato = compacto }: { meses: string[]; series: { nome: string; cor: string; v: number[] }[]; formato?: (n: number) => string }) {
  const tot = meses.map((_, i) => series.reduce((a, s) => a + (s.v[i] || 0), 0));
  const max = Math.max(1, ...tot);
  if (!tot.some(Boolean)) return <div className="vazio-box">Ainda sem números para mostrar.</div>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="barras">
        {meses.map((m, i) => (
          <div key={m} className="b" title={series.map((s) => `${s.nome}: ${formato(s.v[i] || 0)}`).join(" · ")}>
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 11 }}>{tot[i] ? formato(tot[i]) : ""}</span>
            <div className="col-b" style={{ flexDirection: "column-reverse", justifyContent: "flex-start" }}>
              {series.map((s) => <i key={s.nome} style={{ height: `${((s.v[i] || 0) / max) * 100}%`, background: s.cor, borderRadius: 0 }} />)}
            </div>
            <span>{rotMes(m)}</span>
          </div>
        ))}
      </div>
      <div className="legenda">{series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}</span>)}</div>
    </div>
  );
}

/** Funil simples: alcance → cliques → leads → vendas. */
export function Funil({ etapas }: { etapas: { nome: string; v: number; cor: string }[] }) {
  const max = Math.max(1, ...etapas.map((e) => e.v));
  return (
    <div className="stack" style={{ gap: 8 }}>
      {etapas.map((e, i) => {
        const taxa = i > 0 && etapas[i - 1].v ? (e.v / etapas[i - 1].v) * 100 : null;
        return (
          <div key={e.nome} className="stack" style={{ gap: 4 }}>
            <div className="row between"><span className="muted">{e.nome}</span><span><b>{compacto(e.v)}</b>{taxa != null && <span className="apagado"> · {taxa.toFixed(taxa < 1 ? 2 : 1)}%</span>}</span></div>
            <div className="bar" style={{ height: 12 }}><div style={{ width: `${Math.max(2, (e.v / max) * 100)}%`, background: e.cor }} /></div>
          </div>
        );
      })}
    </div>
  );
}

export function Delta({ p, inverso = false }: { p: number | null; inverso?: boolean }) {
  if (p == null || !isFinite(p)) return null;
  const bom = inverso ? p < 0 : p > 0;
  return <span className={`delta ${Math.abs(p) < 0.5 ? "" : bom ? "sobe" : "desce"}`}>{p > 0 ? "▲" : p < 0 ? "▼" : "•"} {Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%</span>;
}
