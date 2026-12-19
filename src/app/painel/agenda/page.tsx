import { db } from "@/lib/db";
import { CampoMes, CampoData } from "@/components/Campos";
import { dataBR, horaBR, hojeISO, waLink } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { criarCompromisso, marcarRealizado, apagar } from "../actions";
import { salvarTipoAgendamento } from "../actions-google";
import CopyButton from "@/components/CopyButton";
import { baseUrl, DIAS } from "@/lib/format";
import { googleConectado, eventosDoPeriodo } from "@/lib/google";
import Janela from "@/components/Janela";
import Dobra from "@/components/Dobra";
import { mesAtual, nomeMes } from "@/lib/format";
import { Plus, ChevronLeft, ChevronRight, Video, Users, Phone, Link2, List, MapPin, CalendarDays as CalendarIcon } from "lucide-react";

const TIPOS: Record<string, string> = { gravacao: "Gravação", reuniao: "Reunião", call: "Call" };
const COR: Record<string, string> = { gravacao: "#ffc857", reuniao: "#c9a6f5", call: "#5ecbff" };
const ICONE: Record<string, any> = { gravacao: Video, reuniao: Users, call: Phone };
const diaSP = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export default async function Agenda({ searchParams }: { searchParams: Promise<{ antigos?: string; mes?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : mesAtual();
  const [yy, mm] = mes.split("-").map(Number);
  const mudaMes = (n: number) => new Date(Date.UTC(yy, mm - 1 + n, 1)).toISOString().slice(0, 7);
  const primeiro = new Date(Date.UTC(yy, mm - 1, 1));
  const iniGrade = new Date(primeiro); iniGrade.setUTCDate(1 - ((primeiro.getUTCDay() + 6) % 7));
  const grade = Array.from({ length: 42 }, (_, i) => { const x = new Date(iniGrade); x.setUTCDate(iniGrade.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  const semanas = grade[35].slice(0, 7) === mes ? 6 : 5;
  const dias = grade.slice(0, semanas * 7);
  const [{ data: doMes }, { data: postsMes }] = await Promise.all([
    d.from("compromissos").select("*,cliente:clientes(nome,whatsapp,cor),marca:marcas(nome)").gte("inicio", `${dias[0]}T03:00:00Z`).lte("inicio", `${dias[dias.length - 1]}T23:59:59-03:00`).order("inicio"),
    d.from("tarefas").select("data_publicacao").gte("data_publicacao", dias[0]).lte("data_publicacao", dias[dias.length - 1]),
  ]);
  let q = d.from("compromissos").select("*,cliente:clientes(nome,whatsapp),marca:marcas(nome)").order("inicio", { ascending: !sp.antigos });
  q = sp.antigos ? q.lt("inicio", hojeISO()).limit(50) : q.gte("inicio", hojeISO());
  const base = await baseUrl();
  const google = await googleConectado();
  const idsDaPlataforma = new Set((doMes || []).map((c: any) => c.google_event_id).filter(Boolean));
  const doGoogle = google ? ((await eventosDoPeriodo(`${dias[0]}T00:00:00-03:00`, `${dias[dias.length - 1]}T23:59:59-03:00`).catch(() => null)) || []).filter((e) => !idsDaPlataforma.has(e.id)) : [];
  const { data: tipos } = await d.from("tipos_agendamento").select("*").order("criado_em");
  const [{ data: comps }, { data: clientes }, { data: marcas }] = await Promise.all([
    q,
    d.from("clientes").select("id,nome").neq("status", "encerrado").order("nome"),
    d.from("marcas").select("id,nome,cliente_id").order("nome"),
  ]);

  return (
    <>
      <div className="titulo">
        <div><p className="data">{nomeMes(mes)}</p><h1>Agenda</h1></div>
        <div className="row">
          <a className="icone-btn" href={`/painel/agenda?mes=${mudaMes(-1)}`} aria-label="Mês anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}><CampoMes name="mes" valor={mes} rotulo="Período" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={`/painel/agenda?mes=${mudaMes(1)}`} aria-label="Próximo mês"><ChevronRight /></a>
          {mes !== mesAtual() && <a className="btn sec sm" href="/painel/agenda">Hoje</a>}
          <Janela titulo="Novo compromisso" botao={<><Plus />Novo</>}>
            <NovoForm clientes={clientes || []} marcas={marcas || []} />
          </Janela>
        </div>
      </div>

      <section className="card cal-card">
        <div className="cal">
          {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((n) => <div key={n} className="cal-sem">{n}</div>)}
          {dias.map((dia) => {
            const evs = (doMes || []).filter((c: any) => diaSP(c.inicio) === dia);
            const nPosts = (postsMes || []).filter((t: any) => t.data_publicacao === dia).length;
            return (
              <div key={dia} className={`cal-dia ${dia.slice(0, 7) !== mes ? "fora" : ""} ${dia === hoje ? "hoje" : ""}`}>
                <div className="cal-n"><b>{Number(dia.slice(8, 10))}</b>{nPosts > 0 && <a href={`/painel?dia=${dia}`} className="cal-posts" title={`${nPosts} post(s) neste dia`}>{nPosts} post{nPosts > 1 ? "s" : ""}</a>}</div>
                {evs.map((c: any) => {
                  const I = ICONE[c.tipo] || Users;
                  return (
                    <Janela key={c.id} titulo={c.titulo} className={`cal-ev ${c.realizado ? "feito" : ""}`} botao={<span style={{ ["--e" as any]: COR[c.tipo] }} className="cal-ev-in"><I size={12} />{horaBR(c.inicio)} {c.cliente?.nome || c.titulo}</span>}>
                      <div className="stack" style={{ gap: 10 }}>
                        <div className="row" style={{ gap: 8 }}><span className="tag" style={{ background: "rgba(255,255,255,.08)", color: COR[c.tipo] }}><I size={12} /> {TIPOS[c.tipo]}</span>{c.realizado && <span className="tag ok">Realizado</span>}</div>
                        <p><b>{dataBR(c.inicio, { weekday: "long", day: "2-digit", month: "long" })}</b> às {horaBR(c.inicio)}</p>
                        {c.cliente && <p>{c.cliente.nome}{c.marca ? ` › ${c.marca.nome}` : ""}</p>}
                        {c.local && <p className="row" style={{ gap: 6 }}><MapPin size={14} />{c.local}</p>}
                        {c.link && <a href={c.link} target="_blank" className="row" style={{ gap: 6 }}><Link2 size={14} />Abrir link</a>}
                        {c.observacoes && <p className="muted">{c.observacoes}</p>}
                        <div className="row" style={{ gap: 6 }}>
                          <a className="btn zap sm" target="_blank" href={waLink(c.cliente?.whatsapp, `Oi! Confirmando: ${c.titulo} em ${dataBR(c.inicio, { weekday: "long", day: "2-digit", month: "2-digit" })} às ${horaBR(c.inicio)}${c.local ? `, em ${c.local}` : ""}${c.link ? `. Link: ${c.link}` : ""} 💜`)}>Confirmar no WhatsApp</a>
                          <form action={marcarRealizado}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="valor" value={c.realizado ? "0" : "1"} /><button className="btn sec sm">{c.realizado ? "Realizado ✓" : "Marcar realizado"}</button></form>
                          <form action={apagar}><input type="hidden" name="tabela" value="compromissos" /><input type="hidden" name="id" value={c.id} /><input type="hidden" name="volta" value={`/painel/agenda?mes=${mes}`} /><Confirm /></form>
                        </div>
                      </div>
                    </Janela>
                  );
                })}
                {doGoogle.filter((e) => diaSP(e.inicio) === dia).map((e) => (
                  <a key={e.id} href={e.meet || e.link} target="_blank" className="cal-ev" title={`Google Agenda: ${e.titulo}`}><span className="cal-ev-in" style={{ ["--e" as any]: "#7ee2b8" }}><CalendarIcon size={12} />{e.diaInteiro ? "" : `${horaBR(e.inicio)} `}{e.titulo}</span></a>
                ))}
              </div>
            );
          })}
        </div>
        <div className="legenda"><span><i style={{ background: COR.gravacao }} />Gravação</span><span><i style={{ background: COR.reuniao }} />Reunião</span><span><i style={{ background: COR.call }} />Call</span>{google && <span><i style={{ background: "#7ee2b8" }} />Google Agenda</span>}<span><i style={{ background: "rgba(255,255,255,.25)" }} />posts do dia (abre Entregas)</span></div>
      </section>
      {!google && <a href="/painel/config?aba=integracoes#google" className="tag warn" style={{ alignSelf: "flex-start" }}>Google Agenda não conectada · conectar</a>}

      <Dobra titulo="Links de agendamento" icone={<Link2 />} resumo={<span className="tag">{(tipos || []).length}</span>}>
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
      </Dobra>

      <Dobra titulo={sp.antigos ? "Compromissos anteriores" : "Lista dos próximos"} icone={<List />} resumo={<span className="tag">{(comps || []).length}</span>}>
        <a href={sp.antigos ? "/painel/agenda" : "/painel/agenda?antigos=1"} className="btn sec sm" style={{ alignSelf: "flex-start" }}>{sp.antigos ? "Ver próximos" : "Ver anteriores"}</a>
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
      </Dobra>
    </>
  );
}

function NovoForm({ clientes, marcas }: { clientes: any[]; marcas: any[] }) {
  return (
        <form action={criarCompromisso} className="form">
          <label>Tipo<select name="tipo"><option value="gravacao">Gravação</option><option value="reuniao">Reunião</option><option value="call">Call de atendimento</option></select></label>
          <label>Título<input name="titulo" required placeholder="Gravação mensal" /></label>
          <label>Cliente<select name="cliente_id" required defaultValue=""><option value="" disabled>Escolha</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Marca / escola<select name="marca_id" defaultValue=""><option value="">—</option>{marcas.map((m) => <option key={m.id} value={m.id}>{clientes.find((c) => c.id === m.cliente_id)?.nome} › {m.nome}</option>)}</select></label>
          <label>Data<input type="date" name="data" required /></label>
          <label>Hora<input type="time" name="hora" defaultValue="09:00" /></label>
          <label>Local<input name="local" placeholder="Endereço" /></label>
          <label>Link (Meet)<input name="link" /></label>
          <label>Preço p/ cliente (gravação por demanda)<input name="preco_cliente" inputMode="decimal" /></label>
          <label className="wide">Observações<textarea name="observacoes" rows={2} /></label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="convidar" defaultChecked /> Mandar convite para o e-mail do cliente</label>
          <button className="btn">Salvar</button>
        </form>
  );
}
