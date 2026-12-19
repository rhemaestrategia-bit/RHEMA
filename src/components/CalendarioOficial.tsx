import { ChevronLeft, ChevronRight, CheckCircle2, Clock3 } from "lucide-react";

export type PostCal = { id: string; dia: string; n?: number; total?: number; formato?: string; titulo: string; categoria?: string | null; detalhe?: string | null; etiqueta?: string | null; situacao: "fazer" | "aprovar" | "pronto"; marca?: string | null };
export type EventoCal = { id: string; dia: string; titulo: string; tipo: string; hora?: string };

const SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const NOME_EV: Record<string, string> = { gravacao: "Gravação", reuniao: "Reunião", call: "Call", evento: "Evento" };

/** Título padrão ("Reels · 06/01") não diz nada: aí mostra o formato. */
const tema = (p: PostCal) => (/·\s*\d{2}\/\d{2}$/.test(p.titulo) || !p.titulo ? (p.formato || "Conteúdo") : p.titulo);

/** Calendário no modelo oficial da Rhema: um cartão por post, com número, categoria, tema, detalhe e etiqueta. */
export default function CalendarioOficial({ mes, nomeMes, cliente, arroba, subtitulo, posts, eventos, hoje, anterior, proximo, imprimir }: {
  mes: string; nomeMes: string; cliente: string; arroba?: string | null; subtitulo?: string; posts: PostCal[]; eventos: EventoCal[]; hoje?: string; anterior?: string; proximo?: string; imprimir?: boolean;
}) {
  const [y, m] = mes.split("-").map(Number);
  const nDias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // começa no domingo, como no PDF
  const celulas = Math.ceil((offset + nDias) / 7) * 7;
  const dia = (i: number) => { const x = new Date(Date.UTC(y, m - 1, 1 + i - offset)); return x.toISOString().slice(0, 10); };
  const total = posts.length;
  const prontos = posts.filter((p) => p.situacao === "pronto").length;
  // Uma cor forte por post (Post 1 roxo escuro, depois as outras), para diferenciar de longe
  const PALETA = ["#3b0f86", "#be185d", "#1d4ed8", "#0f766e", "#c2410c", "#7e22ce", "#a16207", "#0e7490", "#9f1239", "#4d7c0f", "#5b21b6", "#b45309"];
  const tom = (p: PostCal) => PALETA[((p.n || 1) - 1) % PALETA.length];
  const claro = (_p: PostCal) => false;
  const aprovar = posts.filter((p) => p.situacao === "aprovar").length;
  const pct = total ? Math.round((prontos / total) * 100) : 0;
  // Celular: semanas (seg a dom) só com os dias que têm algo
  const diasMes = Array.from({ length: nDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
  const semanas: { ini: string; fim: string; dias: string[] }[] = [];
  for (const d of diasMes) {
    const dow = (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
    if (!semanas.length || dow === 0) semanas.push({ ini: d, fim: d, dias: [] });
    const w = semanas[semanas.length - 1]; w.fim = d;
    if (posts.some((p) => p.dia === d) || eventos.some((e) => e.dia === d)) w.dias.push(d);
  }
  const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const Cartao = ({ p }: { p: PostCal }) => (
    <div className={`co-post ${claro(p) ? "claro" : ""}`} style={{ background: tom(p) }}>
      <small>{p.n ? `Post ${p.n}` : p.formato}{p.categoria ? ` · ${p.categoria}` : ""}</small>
      <b>{tema(p)}</b>
      {(p.detalhe || p.marca) && <span>{p.detalhe || p.marca}</span>}
      {p.etiqueta && <em className="co-tag">{p.etiqueta}</em>}
      {!imprimir && p.situacao !== "fazer" && <span className={`co-st ${p.situacao}`}>{p.situacao === "pronto" ? <><CheckCircle2 size={11} />pronto</> : <><Clock3 size={11} />aprovar</>}</span>}
    </div>
  );
  const Evento = ({ e }: { e: EventoCal }) => (
    <div className="co-ev"><small>{NOME_EV[e.tipo] || "Evento"}{e.hora ? ` · ${e.hora}` : ""}</small><b>{e.titulo}</b></div>
  );
  const legenda = [...posts].filter((p) => p.n).sort((a, b) => (a.n || 0) - (b.n || 0)).filter((p, i, arr) => arr.findIndex((q) => q.n === p.n) === i).slice(0, 12);

  return (
    <section className={`co ${imprimir ? "co-print" : ""}`} id="cronograma">
      <header className="co-cab">
        <div>
          <h2>Calendário · {nomeMes.split(" ")[0].replace(/^./, (l) => l.toUpperCase())} <span>{cliente}</span></h2>
          {subtitulo && <p>{subtitulo}</p>}
        </div>
        <div className="co-dir">
          {arroba && <span className="co-pill">{arroba} · {y}</span>}
          {(anterior || proximo) && (
            <span className="co-nav">
              {anterior && <a href={anterior} aria-label="Mês anterior"><ChevronLeft size={18} /></a>}
              {proximo && <a href={proximo} aria-label="Próximo mês"><ChevronRight size={18} /></a>}
            </span>
          )}
        </div>
      </header>

      {total > 0 && !imprimir && (
        <div className="co-prog">
          <div className="co-prog-num"><b>{pct}%</b><span>do mês concluído</span></div>
          <div className="co-prog-barra"><div className="co-trilho"><i style={{ width: `${pct}%` }} /></div><span>{prontos} de {total} prontos{aprovar ? ` · ${aprovar} para você aprovar` : ""}</span></div>
        </div>
      )}

      {total > 0 && (
        <div className="co-legenda">
          {legenda.map((p) => <span key={p.n}><i style={{ background: tom(p) }} />Post {p.n}</span>)}
          {eventos.length > 0 && <span><i className="ev" />Gravação / reunião</span>}
          <b>{total} {total === 1 ? "post" : "posts"} no mês</b>
        </div>
      )}

      <div className="co-grade">
        {SEM.map((s) => <span key={s} className="co-sem">{s}</span>)}
        {Array.from({ length: celulas }, (_, i) => {
          const d = dia(i);
          const fora = !d.startsWith(mes);
          const ps = fora ? [] : posts.filter((p) => p.dia === d).sort((a, b) => (a.n || 0) - (b.n || 0));
          const evs = fora ? [] : eventos.filter((e) => e.dia === d);
          const tem = ps.length + evs.length > 0;
          return (
            <div key={i} className={`co-dia ${fora ? "fora" : ""} ${tem ? "tem" : "vazio"} ${d === hoje ? "hoje" : ""} ${evs.length && !ps.length ? "so-ev" : ""}`}>
              <span className="co-n"><b>{Number(d.slice(8))}</b><em>{SEM[new Date(d + "T12:00:00Z").getUTCDay()]}</em></span>
              {ps.map((p) => <Cartao key={p.id} p={p} />)}
              {evs.map((e) => <Evento key={e.id} e={e} />)}
            </div>
          );
        })}
      </div>
      {!imprimir && (
        <div className="co-mob">
          <div className="co-mini" aria-hidden="true">
            {["S", "T", "Q", "Q", "S", "S", "D"].map((l, i) => <span key={i} className="l">{l}</span>)}
            {Array.from({ length: (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7 }, (_, i) => <span key={`v${i}`} />)}
            {diasMes.map((d) => {
              const ps = posts.filter((p) => p.dia === d), ev = eventos.some((e) => e.dia === d);
              return <span key={d} className={`dd ${d === hoje ? "hoje" : ""} ${ps.length || ev ? "tem" : ""}`}><b>{Number(d.slice(8))}</b><i>{ps.slice(0, 3).map((p) => <em key={p.id} className={p.situacao} />)}{ev && <em className="ev" />}</i></span>;
            })}
          </div>
          {semanas.filter((w) => w.dias.length).map((w) => (
            <div key={w.ini} className="co-semana">
              <h4>Semana de {ddmm(w.ini)} a {ddmm(w.fim)}</h4>
              {w.dias.map((d) => (
                <div key={d} className={`co-linha ${d === hoje ? "hoje" : ""} ${d < (hoje || "") ? "passou" : ""}`}>
                  <div className="co-data"><b>{d.slice(8, 10)}</b><span>{SEM[new Date(d + "T12:00:00Z").getUTCDay()]}</span></div>
                  <div className="co-itens">
                    {posts.filter((p) => p.dia === d).sort((a, b) => (a.n || 0) - (b.n || 0)).map((p) => <Cartao key={p.id} p={p} />)}
                    {eventos.filter((e) => e.dia === d).map((e) => <Evento key={e.id} e={e} />)}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {total === 0 && eventos.length === 0 && <p className="co-vazio">Nenhum conteúdo previsto para {nomeMes.split(" ")[0]} ainda.</p>}
    </section>
  );
}
