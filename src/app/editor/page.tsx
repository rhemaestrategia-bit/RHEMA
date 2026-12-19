import IdentidadeMarca from "@/components/IdentidadeMarca";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dataBR, etapaNome, hojeISO, limitesMes, mesAtual, nomeMes } from "@/lib/format";
import AtivarNotificacoes from "@/components/Notificacoes";
import Avisos from "@/components/Avisos";
import { entregarEdicao } from "./actions";

export const dynamic = "force-dynamic";

export default async function Editor() {
  const p = await requireStaff();
  const d = db();
  const hoje = hojeISO();
  const mes = mesAtual();
  const { ini, prox } = limitesMes(mes);
  const [{ data: tarefas }, { data: aprovadas }, { data: eventos }] = await Promise.all([
    d.from("tarefas").select("*,cliente:clientes(nome),marca:marcas(nome,ficha,drive_url,cores,fonte_titulo,fonte_texto,logo_url)").eq("editor_id", p.id).in("etapa", ["roteiro", "gravacao", "edicao", "ajuste", "revisao"]).order("prazo", { ascending: true, nullsFirst: false }),
    d.from("tarefas").select("id").eq("editor_id", p.id).gte("aprovado_em", ini).lt("aprovado_em", prox),
    d.from("tarefa_eventos").select("tarefa_id,autor,mensagem,criado_em").eq("tipo", "comentario").order("criado_em", { ascending: false }).limit(200),
  ]);
  const fila = (tarefas || []).filter((t) => t.etapa !== "revisao");
  const enviadas = (tarefas || []).filter((t) => t.etapa === "revisao");

  return (
    <div className="phone" style={{ maxWidth: 760 }}>
      <div className="row between">
        <div className="brandmark" style={{ fontSize: 22 }}>Rhema</div>
        <div className="row">
          {p.papel === "admin" && <a href="/painel" className="btn sec sm">Painel</a>}
          <a href="/sair" className="btn sec sm">Sair</a>
        </div>
      </div>
      <h1>Minhas tarefas</h1>
      <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="card"><span className="muted">Na fila</span><span className="big">{fila.length}</span></div>
        <div className="card"><span className="muted">Em revisão</span><span className="big">{enviadas.length}</span></div>
        <div className="card"><span className="muted">Aprovadas em {nomeMes(mes).split(" ")[0]}</span><span className="big">{aprovadas?.length || 0}</span></div>
      </div>
      <AtivarNotificacoes />
      <Avisos perfilId={p.id} limite={5} />

      {fila.length === 0 && <div className="card"><p>Nenhuma tarefa na sua fila agora. 🎉</p></div>}
      {fila.map((t: any) => {
        const atrasada = t.prazo && t.prazo < hoje;
        const coms = (eventos || []).filter((e) => e.tarefa_id === t.id).slice(0, 3);
        const pasta = t.drive_url || t.marca?.drive_url;
        return (
          <section key={t.id} className="card">
            <div className="row between">
              <span className="muted">{t.cliente?.nome}{t.marca && t.marca.nome !== t.cliente?.nome ? ` › ${t.marca.nome}` : ""}</span>
              <span className={`tag ${t.etapa === "ajuste" ? "warn" : atrasada ? "erro" : "brand"}`}>{t.etapa === "ajuste" ? "Ajuste pedido" : atrasada ? "Atrasada" : etapaNome(t.etapa)}</span>
            </div>
            <h2>{t.titulo}</h2>
            <p className="muted">{t.formato}{t.redes ? ` · ${t.redes}` : ""}{t.prazo ? ` · prazo ${dataBR(t.prazo, { weekday: "short", day: "2-digit", month: "2-digit" })}` : ""}</p>
            {t.briefing && <p style={{ whiteSpace: "pre-wrap" }}><b>Briefing:</b> {t.briefing}</p>}
            {coms.map((c, i) => <p key={i} className="aviso"><b>{c.autor}:</b> {c.mensagem}</p>)}
            {t.marca && (t.marca.ficha || t.marca.cores || t.marca.fonte_titulo) && <details><summary style={{ cursor: "pointer" }}><b>Identidade de {t.marca.nome}</b></summary><IdentidadeMarca m={t.marca} /></details>}
            <div className="row">
              {pasta ? <a className="btn sec" href={pasta} target="_blank">📁 Abrir pasta no Drive</a> : <span className="muted">Pasta do Drive ainda não cadastrada.</span>}
            </div>
            <form action={entregarEdicao} className="stack" style={{ gap: 10 }}>
              <input type="hidden" name="id" value={t.id} />
              <label>Link do arquivo editado (no Drive)<input name="arquivo_url" defaultValue={t.arquivo_url || ""} placeholder="https://drive.google.com/..." /></label>
              <label>Comentário (opcional)<input name="nota" /></label>
              <div className="row">
                <button className="btn" name="pronto" value="1">✓ Marcar como pronto</button>
                <button className="btn sec" name="pronto" value="0">Salvar sem entregar</button>
              </div>
            </form>
          </section>
        );
      })}

      {enviadas.length > 0 && (
        <section className="card">
          <h2>Aguardando revisão</h2>
          {enviadas.map((t: any) => <div key={t.id} className="row between"><span>{t.cliente?.nome} · {t.titulo}</span><span className="tag">Em revisão</span></div>)}
        </section>
      )}
    </div>
  );
}
