import MarcaRhema from "@/components/MarcaRhema";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { horariosLivres, type Tipo } from "@/lib/agendamento";
import { dataBR, horaBR } from "@/lib/format";
import { agendar } from "./actions";

export const dynamic = "force-dynamic";

export default async function Agendar({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string; d?: string; h?: string; ok?: string; erro?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const d = db();
  const { data: tipo } = await d.from("tipos_agendamento").select("*").eq("slug", slug).eq("ativo", true).maybeSingle();
  if (!tipo) notFound();
  const cliente = sp.c ? (await d.from("clientes").select("id,nome,tipo,contato_nome,email,whatsapp,endereco").eq("id", sp.c).maybeSingle()).data : null;
  if (!cliente && !tipo.para_leads) notFound();
  const marcas = cliente?.tipo === "parceira" ? (await d.from("marcas").select("id,nome").eq("cliente_id", cliente.id).order("nome")).data || [] : [];
  const base = `/agendar/${slug}?${new URLSearchParams(sp.c ? { c: sp.c } : {})}`;
  const sep = base.endsWith("?") ? "" : "&";

  if (sp.ok) {
    const { data: comp } = await d.from("compromissos").select("titulo,inicio,link,local").eq("id", sp.ok).maybeSingle();
    return (
      <div className="phone" style={{ paddingBottom: 40 }}>
        <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
        <section className="card ok-card">
          <h1 style={{ fontSize: 28 }}>Agendado!</h1>
          {comp && <p style={{ fontSize: 17 }}><b>{dataBR(comp.inicio, { weekday: "long", day: "numeric", month: "long" })} às {horaBR(comp.inicio)}</b></p>}
          {comp?.link && <a className="btn" href={comp.link} target="_blank">Link da chamada (Google Meet)</a>}
          {comp?.local && <p>Local: {comp.local}</p>}
          <p className="muted">Você vai receber o convite por e-mail para colocar na sua agenda. Se precisar mudar, responda o convite ou fale com a Rhema no WhatsApp.</p>
        </section>
      </div>
    );
  }

  const livres = await horariosLivres(tipo as Tipo);
  const dias = [...new Set(livres.map((l) => l.dia))];
  const diaSel = sp.d && dias.includes(sp.d) ? sp.d : null;
  const horaSel = diaSel && sp.h ? livres.find((l) => l.dia === diaSel && l.hora === sp.h) : null;

  return (
    <div className="phone" style={{ paddingBottom: 40 }}>
      <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tipo.nome}</h1>
        <p className="muted">{tipo.descricao ? `${tipo.descricao}. ` : ""}{tipo.duracao_min} minutos, {tipo.online ? "online pelo Google Meet" : "presencial"}{cliente ? ` · ${cliente.nome}` : ""}</p>
      </div>
      {sp.erro && <p className="erro">Esse horário acabou de ser ocupado. Escolha outro.</p>}

      <section className="card">
        <h2>1. Escolha o dia</h2>
        {!dias.length && <p className="muted">Sem horários livres nas próximas 3 semanas. Fale com a Rhema pelo WhatsApp.</p>}
        <div className="row" style={{ gap: 8 }}>
          {dias.map((dia) => (
            <a key={dia} href={`${base}${sep}d=${dia}`} className={dia === diaSel ? "btn sm" : "btn sec sm"} style={{ textTransform: "capitalize" }}>
              {dataBR(dia, { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "")}
            </a>
          ))}
        </div>
      </section>

      {diaSel && (
        <section className="card">
          <h2>2. Escolha o horário</h2>
          <div className="row" style={{ gap: 8 }}>
            {livres.filter((l) => l.dia === diaSel).map((l) => (
              <a key={l.hora} href={`${base}${sep}d=${diaSel}&h=${l.hora}`} className={l.hora === horaSel?.hora ? "btn sm" : "btn sec sm"}>{l.hora}</a>
            ))}
          </div>
        </section>
      )}

      {horaSel && (
        <form action={agendar} className="card">
          <h2>3. Seus dados</h2>
          <p><b style={{ textTransform: "capitalize" }}>{dataBR(horaSel.dia, { weekday: "long", day: "numeric", month: "long" })} às {horaSel.hora}</b></p>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="inicio" value={horaSel.inicio} />
          {cliente && <input type="hidden" name="cliente_id" value={cliente.id} />}
          <label>Seu nome<input name="nome" required defaultValue={cliente?.contato_nome || ""} /></label>
          <label>E-mail (para receber o convite)<input name="email" type="email" required defaultValue={cliente?.email || ""} /></label>
          <label>WhatsApp<input name="telefone" defaultValue={cliente?.whatsapp || ""} /></label>
          {marcas.length > 0 && (
            <label>Escola / marca<select name="marca_id" required defaultValue=""><option value="" disabled>Escolha</option>{marcas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
          )}
          {!tipo.online && <label>Endereço da gravação<input name="local" required defaultValue={cliente?.endereco || ""} /></label>}
          <label>Observações<textarea name="observacoes" rows={3} placeholder={tipo.tipo === "gravacao" ? "O que vamos gravar, quem participa..." : "O que você quer conversar"} /></label>
          <button className="btn full">Confirmar agendamento</button>
        </form>
      )}
    </div>
  );
}
