import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { dataBR, horaBR, hojeISO } from "@/lib/format";
import { Video, Users, Phone, MapPin, Link2, CalendarPlus } from "lucide-react";

/** Agenda do cliente: só compromissos (gravações, reuniões, calls) e os botões para marcar horário. */
export default async function AgendaCliente() {
  const c = await requireCliente();
  const d = db();
  const agora = new Date();
  const passado = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: tiposAg }, { data: comps }] = await Promise.all([
    d.from("tipos_agendamento").select("nome,slug").eq("ativo", true).eq("para_leads", false).order("criado_em"),
    d.from("compromissos").select("*,marca:marcas(nome)").eq("cliente_id", c.id).gte("inicio", passado).order("inicio"),
  ]);
  const proximos = (comps || []).filter((x) => new Date(x.inicio) >= new Date(agora.getTime() - 3 * 3600e3));
  const anteriores = (comps || []).filter((x) => new Date(x.inicio) < new Date(agora.getTime() - 3 * 3600e3)).reverse();
  const hoje = hojeISO();
  const ICONE: Record<string, any> = { gravacao: Video, reuniao: Users, call: Phone };
  const NOME: Record<string, string> = { gravacao: "Gravação", reuniao: "Reunião", call: "Call" };
  const Item = ({ x, apagado }: { x: any; apagado?: boolean }) => {
    const I = ICONE[x.tipo] || Users;
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(x.inicio));
    return (
      <div className="ag-comp" style={{ opacity: apagado ? 0.6 : 1 }}>
        <div className="datebox"><span>{dataBR(x.inicio, { weekday: "short" }).replace(".", "").toUpperCase()}</span><b>{dataBR(x.inicio, { day: "2-digit" })}</b></div>
        <div className="stack" style={{ gap: 3, flex: 1, minWidth: 0 }}>
          <span className="tag" style={{ alignSelf: "flex-start" }}><I size={12} /> {NOME[x.tipo] || "Compromisso"}{dia === hoje ? " · hoje" : ""}</span>
          <b>{horaBR(x.inicio)} · {x.titulo}</b>
          {x.marca?.nome && <span className="muted">{x.marca.nome}</span>}
          {x.local && <span className="muted row" style={{ gap: 4 }}><MapPin size={13} />{x.local}</span>}
          {x.link && !apagado && <a href={x.link} target="_blank" className="row" style={{ gap: 4 }}><Link2 size={13} />Entrar na chamada</a>}
        </div>
      </div>
    );
  };

  return (
    <>
      <h1>Agenda</h1>
      {(tiposAg || []).length > 0 && (
        <section className="card">
          <h2 className="row" style={{ gap: 8 }}><CalendarPlus size={18} />Marcar com a Rhema</h2>
          <div className="row" style={{ flexWrap: "wrap" }}>{tiposAg!.map((t) => <a key={t.slug} className="btn" href={`/agendar/${t.slug}?c=${c.id}`}>{t.nome}</a>)}</div>
        </section>
      )}
      <section className="stack" style={{ gap: 10 }}>
        <h2>Próximos compromissos</h2>
        {proximos.map((x) => <Item key={x.id} x={x} />)}
        {!proximos.length && <div className="vazio-box">Nenhum compromisso marcado. Use os botões acima para marcar uma gravação ou reunião.</div>}
      </section>
      {anteriores.length > 0 && (
        <details className="card">
          <summary style={{ cursor: "pointer" }}><b>Últimos 30 dias</b> <span className="muted">({anteriores.length})</span></summary>
          <div className="stack" style={{ gap: 8, marginTop: 10 }}>{anteriores.map((x) => <Item key={x.id} x={x} apagado />)}</div>
        </details>
      )}
    </>
  );
}
