import { db } from "@/lib/db";
import { dataBR, horaBR, hojeISO, waLink } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { criarCompromisso, marcarRealizado, apagar } from "../actions";

const TIPOS: Record<string, string> = { gravacao: "Gravação", reuniao: "Reunião", call: "Call" };

export default async function Agenda({ searchParams }: { searchParams: Promise<{ antigos?: string }> }) {
  const sp = await searchParams;
  const d = db();
  let q = d.from("compromissos").select("*,cliente:clientes(nome,whatsapp),marca:marcas(nome)").order("inicio", { ascending: !sp.antigos });
  q = sp.antigos ? q.lt("inicio", hojeISO()).limit(50) : q.gte("inicio", hojeISO());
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
      <p className="muted">O agendamento automático pelo link (ligado ao Google Agenda) entra na próxima etapa. Por enquanto, registre aqui: o compromisso aparece no app do cliente.</p>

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
          <button className="btn">Salvar</button>
        </form>
      </section>
    </>
  );
}
