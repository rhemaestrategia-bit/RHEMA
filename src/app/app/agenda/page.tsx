import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { dataBR, horaBR, hojeISO, statusCliente } from "@/lib/format";

export default async function AgendaCliente() {
  const c = await requireCliente();
  const d = db();
  const ini = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const fim = new Date(Date.now() + 45 * 864e5).toISOString().slice(0, 10);
  const { data: tiposAg } = await d.from("tipos_agendamento").select("nome,slug").eq("ativo", true).eq("para_leads", false).order("criado_em");
  const [{ data: tarefas }, { data: comps }] = await Promise.all([
    d.from("tarefas").select("titulo,etapa,data_publicacao,formato,redes,token_aprovacao,marca:marcas(nome)").eq("cliente_id", c.id).gte("data_publicacao", ini).lte("data_publicacao", fim),
    d.from("compromissos").select("*,marca:marcas(nome)").eq("cliente_id", c.id).gte("inicio", ini).lte("inicio", fim + "T23:59:59"),
  ]);
  type Item = { dia: string; hora?: string; titulo: string; sub: string; tag: { txt: string; cls: string }; href?: string; comp?: boolean };
  const itens: Item[] = [
    ...(tarefas || []).map((t: any) => ({
      dia: t.data_publicacao,
      titulo: t.formato || t.titulo,
      sub: [c.tipo === "parceira" ? t.marca?.nome : null, t.redes].filter(Boolean).join(" · "),
      tag: statusCliente(t.etapa),
      href: t.etapa === "aprovacao" ? `/aprovar/${t.token_aprovacao}` : undefined,
    })),
    ...(comps || []).map((x: any) => ({
      dia: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(x.inicio)),
      hora: horaBR(x.inicio),
      titulo: x.titulo,
      sub: [x.marca?.nome, x.local, x.link ? "online" : null].filter(Boolean).join(" · "),
      tag: { txt: x.tipo === "gravacao" ? "Gravação" : x.tipo === "call" ? "Call" : "Reunião", cls: "warn" },
      href: x.link || undefined,
      comp: true,
    })),
  ];
  itens.sort((a, b) => (a.dia + (a.hora || "")).localeCompare(b.dia + (b.hora || "")));
  const dias = [...new Set(itens.map((i) => i.dia))];
  const hoje = hojeISO();

  return (
    <>
      <h1>Agenda</h1>
      {(tiposAg || []).length > 0 && (
        <section className="card">
          <h2>Agendar com a Rhema</h2>
          <div className="row">{tiposAg!.map((t) => <a key={t.slug} className="btn sec sm" href={`/agendar/${t.slug}?c=${c.id}`}>{t.nome}</a>)}</div>
        </section>
      )}
      <div className="row" style={{ gap: 6 }}>
        <span className="tag muted">Em produção</span><span className="tag warn">Aguardando você</span><span className="tag brand">Aprovado</span><span className="tag ok">Publicado</span>
      </div>
      {dias.map((dia) => (
        <section key={dia} className="stack" style={{ gap: 8 }}>
          <span className="muted" style={{ fontWeight: 700 }}>{dia === hoje ? "Hoje · " : ""}{dataBR(dia, { weekday: "long", day: "2-digit", month: "2-digit" })}</span>
          {itens.filter((i) => i.dia === dia).map((i, k) => {
            const conteudo = (
              <>
                <span><b>{i.hora ? `${i.hora} · ` : ""}{i.titulo}</b><br /><span className="muted">{i.sub}</span></span>
                <span className={`tag ${i.tag.cls}`}>{i.tag.txt}</span>
              </>
            );
            return i.href ? <a key={k} href={i.href} target={i.comp ? "_blank" : undefined} className="item" style={{ textDecoration: "none" }}>{conteudo}</a> : <div key={k} className="item">{conteudo}</div>;
          })}
        </section>
      ))}
      {!dias.length && <div className="card"><p>Nada agendado para as próximas semanas ainda.</p></div>}
    </>
  );
}
