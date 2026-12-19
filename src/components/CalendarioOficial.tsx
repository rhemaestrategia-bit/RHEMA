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
  // tom do cartão pelo número do post, do mais escuro ao mais claro
  const tom = (p: PostCal) => { const k = p.total && p.total > 1 ? ((p.n || 1) - 1) / (p.total - 1) : 0; return `color-mix(in srgb, #3b0f86 ${Math.round(100 - k * 62)}%, #c4b5fd)`; };
  const claro = (p: PostCal) => p.total && p.total > 1 && ((p.n || 1) - 1) / (p.total - 1) > 0.72;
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

      {total > 0 && (
        <div className="co-legenda">
          {legenda.map((p) => <span key={p.n}><i style={{ background: tom(p) }} />Post {p.n}</span>)}
          {eventos.length > 0 && <span><i className="ev" />Gravação / reunião</span>}
          <b>{prontos > 0 && !imprimir ? `${prontos} de ${total} prontos · ` : ""}{total} {total === 1 ? "post" : "posts"} no mês</b>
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
              {ps.map((p) => (
                <div key={p.id} className={`co-post ${claro(p) ? "claro" : ""}`} style={{ background: tom(p) }}>
                  <small>{p.n ? `Post ${p.n}` : p.formato}{p.categoria ? ` · ${p.categoria}` : p.n && p.formato ? ` · ${p.formato}` : ""}</small>
                  <b>{tema(p)}</b>
                  {(p.detalhe || p.marca) && <span>{p.detalhe || p.marca}</span>}
                  {p.etiqueta && <em className="co-tag">{p.etiqueta}</em>}
                  {!imprimir && p.situacao !== "fazer" && <span className={`co-st ${p.situacao}`}>{p.situacao === "pronto" ? <><CheckCircle2 size={11} />pronto</> : <><Clock3 size={11} />aprovar</>}</span>}
                </div>
              ))}
              {evs.map((e) => (
                <div key={e.id} className="co-ev">
                  <small>{NOME_EV[e.tipo] || "Evento"}{e.hora ? ` · ${e.hora}` : ""}</small>
                  <b>{e.titulo}</b>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {total === 0 && eventos.length === 0 && <p className="co-vazio">Nenhum conteúdo previsto para {nomeMes.split(" ")[0]} ainda.</p>}
    </section>
  );
}
