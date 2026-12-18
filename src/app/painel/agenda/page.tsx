import { db } from "@/lib/db";
import { dataBR, horaBR, hojeISO, waLink } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { criarCompromisso, marcarRealizado, apagar } from "../actions";
import { salvarTipoAgendamento } from "../actions-google";
import CopyButton from "@/components/CopyButton";
import { baseUrl, DIAS } from "@/lib/format";
import { googleConectado } from "@/lib/google";

const TIPOS: Record<string, string> = { gravacao: "Gravação", reuniao: "Reunião", call: "Call" };

export default async function Agenda({ searchParams }: { searchParams: Promise<{ antigos?: string }> }) {
  const sp = await searchParams;
  const d = db();
  let q = d.from("compromissos").select("*,cliente:clientes(nome,whatsapp),marca:marcas(nome)").order("inicio", { ascending: !sp.antigos });
  q = sp.antigos ? q.lt("inicio", hojeISO()).limit(50) : q.gte("inicio", hojeISO());
  const base = await baseUrl();
  const google = await googleConectado();
  const { data: tipos } = await d.from("tipos_agendamento").select("*").order("criado_em");
  const [{ data: comps }, { data: clientes }, { data: marcas }] = await Promise.all([
    q,
    d.from("clientes").select("id,nome").neq("status", "encerrado").order("nome"),
    d.from("marcas").select("id,nome,cliente_id").order("nome"),
  ]);

  return (
    <>
      <div className="row between">
        <h1>Agenda</h1>
        <a href={sp.antigos ? "/painel/agenda" : "/painel/agenda?antigos=1"} className="btn sec">{sp.antigos ? "Ver próximos" : "Ver anteriores"}</a>
      </div>
      {!google && <p className="tag warn" style={{ alignSelf: "flex-start" }}>Google Agenda ainda não conectado: os links funcionam, mas sem conferir sua agenda e sem criar o evento. Conecte em Configurações.</p>}

      <section className="card">
        <h2>Links de agendamento</h2>
        <p className="muted">Mande pelo WhatsApp. A pessoa escolhe um horário livre, e o evento entra na sua agenda e na dela. Para clientes, use o botão "Agendar" na ficha do cliente: o link já vai com o nome dele.</p>
        {(tipos || []).map((t) => (
          <div key={t.id} className="linha-item" style={{ flexWrap: "wrap" }}>
            <div className="stack" style={{ gap: 2 }}>
              <b>{t.nome}{!t.ativo && <span className="tag" style={{ marginLeft: 8 }}>Desligado</span>}</b>
              <span className="muted">{t.duracao_min} min, {t.online ? "online" : "presencial"}, {t.dias.map((x: number) => DIAS[x].slice(0, 3).toLowerCase()).join(", ")} das {t.hora_ini} às {t.hora_fim}{t.limite_dia ? `, até ${t.limite_dia} por dia` : ""}{t.para_leads ? ", aberto para novos contatos" : ", só clientes"}</span>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {t.para_leads && <CopyButton text={`${base}/agendar/${t.slug}`} label="Copiar link" className="btn sec sm" />}
              <details>
                <summary className="btn sec sm" style={{ listStyle: "none" }}>Editar</summary>
                <form action={salvarTipoAgendamento} className="form" style={{ marginTop: 10, minWidth: 320 }}>
                  <input type="hidden" name="id" value={t.id} />
                  <label>Nome<input name="nome" defaultValue={t.nome} /></label>
                  <label>Tipo<select name="tipo" defaultValue={t.tipo}><option value="reuniao">Reunião</option><option value="gravacao">Gravação</option><option value="call">Call</option></select></label>
                  <label>Duração (min)<input name="duracao_min" type="number" defaultValue={t.duracao_min} /></label>
                  <label>Intervalo entre horários (min)<input name="intervalo_min" type="number" defaultValue={t.intervalo_min} /></label>
                  <label>Das<input type="time" name="hora_ini" defaultValue={t.hora_ini} /></label>
                  <label>Até<input type="time" name="hora_fim" defaultValue={t.hora_fim} /></label>
                  <label>Limite por dia<input name="limite_dia" type="number" defaultValue={t.limite_dia ?? ""} placeholder="sem limite" /></label>
                  <label>Antecedência mínima (horas)<input name="antecedencia_horas" type="number" defaultValue={t.antecedencia_horas} /></label>
                  <div className="wide row" style={{ gap: 12 }}>{DIAS.map((dn, i) => <label key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><input type="checkbox" name="dias" value={i} defaultChecked={t.dias.includes(i)} />{dn.slice(0, 3)}</label>)}</div>
                  <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="online" defaultChecked={t.online} /> Online (Google Meet)</label>
                  <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="para_leads" defaultChecked={t.para_leads} /> Aberto para novos contatos</label>
                  <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="hidden" name="ativo" value="off" /><input type="checkbox" name="ativo" value="on" defaultChecked={t.ativo} /> Ligado</label>
                  <label className="wide">Descrição<input name="descricao" defaultValue={t.descricao || ""} /></label>
                  <button className="btn sec">Salvar</button>
                </form>
              </details>
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <div className="tablebox">
          <table>
            <thead><tr><th>Quando</th><th>Tipo</th><th>Compromisso</th><th>Cliente</th><th>Local / link</th><th></th></tr></thead>
            <tbody>
              {(comps || []).map((c: any) => (
                <tr key={c.id}>
                  <td><b>{dataBR(c.inicio, { weekday: "short", day: "2-digit", month: "2-digit" })}</b> {horaBR(c.inicio)}</td>
                  <td><span className="tag brand">{TIPOS[c.tipo]}</span></td>
                  <td>{c.titulo}{c.observacoes && <div className="muted">{c.observacoes}</div>}</td>
                  <td>{c.cliente?.nome}{c.marca ? ` › ${c.marca.nome}` : ""}</td>
                  <td>{c.link ? <a href={c.link} target="_blank">Abrir link</a> : c.local || "—"}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <a className="btn zap sm" target="_blank" href={waLink(c.cliente?.whatsapp, `Oi! Confirmando: ${c.titulo} em ${dataBR(c.inicio, { weekday: "long", day: "2-digit", month: "2-digit" })} às ${horaBR(c.inicio)}${c.local ? `, em ${c.local}` : ""}${c.link ? `. Link: ${c.link}` : ""} 💜`)}>Confirmar</a>
                      <form action={marcarRealizado}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="valor" value={c.realizado ? "0" : "1"} /><button className="btn sec sm">{c.realizado ? "Realizado ✓" : "Marcar realizado"}</button></form>
                      <form action={apagar}><input type="hidden" name="tabela" value="compromissos" /><input type="hidden" name="id" value={c.id} /><input type="hidden" name="volta" value="/painel/agenda" /><Confirm /></form>
                    </div>
                  </td>
                </tr>
              ))}
              {!comps?.length && <tr><td colSpan={6} className="muted">Nenhum compromisso.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Novo compromisso</h2>
        <form action={criarCompromisso} className="form">
          <label>Tipo<select name="tipo"><option value="gravacao">Gravação</option><option value="reuniao">Reunião</option><option value="call">Call de atendimento</option></select></label>
          <label>Título<input name="titulo" required placeholder="Gravação mensal" /></label>
          <label>Cliente<select name="cliente_id" required defaultValue=""><option value="" disabled>Escolha</option>{(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Marca / escola<select name="marca_id" defaultValue=""><option value="">—</option>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{(clientes || []).find((c) => c.id === m.cliente_id)?.nome} › {m.nome}</option>)}</select></label>
          <label>Data<input type="date" name="data" required /></label>
          <label>Hora<input type="time" name="hora" defaultValue="09:00" /></label>
          <label>Local<input name="local" placeholder="Endereço" /></label>
          <label>Link (Meet)<input name="link" /></label>
          <label>Preço p/ cliente (gravação por demanda)<input name="preco_cliente" inputMode="decimal" /></label>
          <label className="wide">Observações<textarea name="observacoes" rows={2} /></label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="convidar" defaultChecked /> Mandar convite para o e-mail do cliente</label>
          <button className="btn">Salvar</button>
        </form>
      </section>
    </>
  );
}
