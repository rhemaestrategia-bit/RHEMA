"use client";
import { useState } from "react";
import { Film, Image as Foto, GalleryHorizontal, Smartphone, Video, Users, Phone, ChevronLeft, ChevronRight } from "lucide-react";

export type ItemCal = { id: string; dia: string; tipo: "post" | "compromisso"; titulo: string; formato?: string; situacao?: "fazer" | "aprovar" | "pronto"; numero?: string; marca?: string; hora?: string; comp?: string; link?: string };

const SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const NOME_SIT = { fazer: "Em produção", aprovar: "Para você aprovar", pronto: "Pronto" };
const icone = (f?: string) => { const x = (f || "").toLowerCase(); return x.includes("carross") ? GalleryHorizontal : x.includes("foto") || x.includes("criativo") ? Foto : x.includes("story") ? Smartphone : Film; };
const iconeComp = (t?: string) => t === "gravacao" ? Video : t === "call" ? Phone : Users;

/** Calendário do mês: cada dia mostra pontinhos coloridos; tocando no dia abre o que tem nele. */
export default function CalendarioCliente({ mes, nomeMes, itens, hoje, cor, anterior, proximo }: { mes: string; nomeMes: string; itens: ItemCal[]; hoje: string; cor: string; anterior: string; proximo: string }) {
  const [y, m] = mes.split("-").map(Number);
  const nDias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const dias = Array.from({ length: nDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
  const doDia = (d: string) => itens.filter((x) => x.dia === d);
  const inicial = hoje.startsWith(mes) && doDia(hoje).length ? hoje : dias.find((d) => d >= (hoje.startsWith(mes) ? hoje : `${mes}-01`) && doDia(d).length) || dias.find((d) => doDia(d).length) || (hoje.startsWith(mes) ? hoje : dias[0]);
  const [sel, setSel] = useState(inicial);
  const posts = itens.filter((x) => x.tipo === "post");
  const prontos = posts.filter((x) => x.situacao === "pronto").length;
  const pct = posts.length ? Math.round((prontos / posts.length) * 100) : 0;
  const lista = doDia(sel).sort((a, b) => (a.tipo === "compromisso" ? -1 : 1) - (b.tipo === "compromisso" ? -1 : 1));
  const rotDia = new Date(sel + "T12:00:00Z").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <section className="cal" id="cronograma" style={{ ["--cc" as any]: cor }}>
      <div className="cal-topo">
        <a href={anterior} aria-label="Mês anterior" className="cal-seta"><ChevronLeft size={18} /></a>
        <div className="cal-titulo">
          <span>Cronograma</span>
          <b>{nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}</b>
        </div>
        <a href={proximo} aria-label="Próximo mês" className="cal-seta"><ChevronRight size={18} /></a>
      </div>
      {posts.length > 0 && (
        <div className="cal-prog">
          <div className="barra"><i style={{ width: `${pct}%` }} /></div>
          <span>{prontos} de {posts.length} conteúdos prontos</span>
        </div>
      )}
      <div className="cal-grade" role="grid" aria-label={`Calendário de ${nomeMes}`}>
        {SEMANA.map((s) => <span key={s} className="cal-sem">{s}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`v${i}`} />)}
        {dias.map((d) => {
          const its = doDia(d);
          const ps = its.filter((x) => x.tipo === "post");
          const temComp = its.some((x) => x.tipo === "compromisso");
          return (
            <button key={d} type="button" onClick={() => setSel(d)} className={`cal-dia ${d === hoje ? "hoje" : ""} ${d === sel ? "sel" : ""} ${d < hoje ? "passou" : ""} ${its.length ? "tem" : ""}`} aria-pressed={d === sel} aria-label={`${Number(d.slice(8))}${its.length ? `, ${its.length} ${its.length === 1 ? "item" : "itens"}` : ""}`}>
              <span className="n">{Number(d.slice(8))}</span>
              <span className="pts">
                {ps.slice(0, 3).map((p) => <i key={p.id} className={`pt ${p.situacao}`} />)}
                {ps.length > 3 && <em>+{ps.length - 3}</em>}
                {temComp && <i className="pt comp" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="cal-legenda"><span><i className="pt fazer" />em produção</span><span><i className="pt aprovar" />para aprovar</span><span><i className="pt pronto" />pronto</span><span><i className="pt comp" />gravação/reunião</span></div>

      <div className="cal-detalhe">
        <b className="cal-dia-nome">{rotDia}</b>
        {lista.length === 0 && <p className="apagado" style={{ margin: 0 }}>Nada marcado neste dia.</p>}
        {lista.map((x) => {
          if (x.tipo === "compromisso") { const I = iconeComp(x.comp); return (
            <a key={x.id} href="/app/agenda" className="cal-item comp"><span className="ic"><I size={16} /></span><span className="tx"><b>{x.hora} · {x.titulo}</b><span>{x.comp === "gravacao" ? "Gravação" : x.comp === "call" ? "Call" : "Reunião"}</span></span></a>
          ); }
          const I = icone(x.formato);
          const Tag = x.situacao === "aprovar" ? "a" : "div";
          return (
            <Tag key={x.id} {...(x.situacao === "aprovar" ? { href: "/app/aprovacoes" } : {})} className={`cal-item ${x.situacao}`}>
              <span className="ic"><I size={16} /></span>
              <span className="tx"><b>{x.formato || x.titulo}{x.numero ? <small> {x.numero}</small> : null}</b><span>{x.marca ? `${x.marca} · ` : ""}{NOME_SIT[x.situacao || "fazer"]}</span></span>
              {x.situacao === "aprovar" && <span className="tag warn">Aprovar</span>}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
