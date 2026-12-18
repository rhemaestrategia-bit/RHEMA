import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { baseUrl, dataBR, ETAPAS, horaBR, waLink } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import Confirm from "@/components/Confirm";
import { salvarTarefa, apagar } from "../../actions";

export default async function Tarefa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = db();
  const { data: t } = await d.from("tarefas").select("*,cliente:clientes(id,nome,whatsapp)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: eventos }, { data: editores }, { data: marcas }, { data: servicos }] = await Promise.all([
    d.from("tarefa_eventos").select("*").eq("tarefa_id", id).order("criado_em", { ascending: false }),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("marcas").select("id,nome").eq("cliente_id", t.cliente_id),
    d.from("servicos").select("id,nome").eq("ativo", true),
  ]);
  const link = `${await baseUrl()}/entrar?volta=/app/aprovacoes`;

  return (
    <>
      <div className="row between">
        <div>
          <a href="/painel/producao" className="muted">← Produção</a>
          <h1>{t.titulo}</h1>
          <a href={`/painel/clientes/${t.cliente?.id}`}>{t.cliente?.nome}</a>
        </div>
        <div className="row">
          <a className="btn zap" target="_blank" href={waLink(t.cliente?.whatsapp, `Oi! Tem post novo esperando sua aprovação no app da Rhema 💜 Entre com seu código: ${link}`)}>Enviar para aprovação</a>
          <CopyButton text={link} label="Copiar link de aprovação" />
        </div>
      </div>
      {t.aprovado_em && <p className="tag ok" style={{ alignSelf: "flex-start" }}>Aprovado em {dataBR(t.aprovado_em)} {horaBR(t.aprovado_em)} por {t.aprovado_por}</p>}

      <section className="card">
        <form action={salvarTarefa} className="form">
          <input type="hidden" name="id" value={t.id} />
          <label>Título<input name="titulo" defaultValue={t.titulo} required /></label>
          <label>Etapa<select name="etapa" defaultValue={t.etapa}>{ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
          <label>Marca / escola<select name="marca_id" defaultValue={t.marca_id || ""}><option value="">—</option>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
          <label>Editor<select name="editor_id" defaultValue={t.editor_id || ""}><option value="">—</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select></label>
          <label>Formato<input name="formato" defaultValue={t.formato || ""} /></label>
          <label>Redes<input name="redes" defaultValue={t.redes || ""} /></label>
          <label>Data de publicação<input type="date" name="data_publicacao" defaultValue={t.data_publicacao || ""} /></label>
          <label>Prazo da edição<input type="date" name="prazo" defaultValue={t.prazo || ""} /></label>
          <label>Serviço<select name="servico_id" defaultValue={t.servico_id || ""}><option value="">—</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
          <label>Preço p/ cliente (por demanda)<input name="preco_cliente" inputMode="decimal" defaultValue={t.preco_cliente ?? ""} /></label>
          <label className="wide">Pasta no Drive{t.drive_url && <a href={t.drive_url} target="_blank"> (abrir)</a>}<input name="drive_url" defaultValue={t.drive_url || ""} /></label>
          <label className="wide">Arquivo editado (link){t.arquivo_url && <a href={t.arquivo_url} target="_blank"> (abrir)</a>}<input name="arquivo_url" defaultValue={t.arquivo_url || ""} /></label>
          <label className="wide">Briefing / roteiro<textarea name="briefing" rows={3} defaultValue={t.briefing || ""} /></label>
          <label className="wide">Legenda (o cliente vê na aprovação)<textarea name="legenda" rows={4} defaultValue={t.legenda || ""} /></label>
          <label className="wide">Comentário para a equipe (vai para o histórico)<textarea name="nota" rows={2} /></label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="extra" defaultChecked={t.extra} style={{ width: "auto" }} /> Fora da grade (extra)</label>
          <button className="btn">Salvar</button>
        </form>
      </section>

      <section className="card">
        <h2>Histórico</h2>
        {(eventos || []).map((e) => (
          <div key={e.id} className="row" style={{ alignItems: "flex-start" }}>
            <span className="muted" style={{ minWidth: 120 }}>{dataBR(e.criado_em, { day: "2-digit", month: "2-digit" })} {horaBR(e.criado_em)}</span>
            <span><b>{e.autor}</b> · {e.tipo === "etapa" ? "moveu" : e.tipo} {e.mensagem}</span>
          </div>
        ))}
        {!eventos?.length && <p className="muted">Sem registros ainda.</p>}
      </section>

      <form action={apagar}>
        <input type="hidden" name="tabela" value="tarefas" /><input type="hidden" name="id" value={t.id} /><input type="hidden" name="volta" value="/painel/producao" />
        <Confirm label="Apagar esta tarefa" msg="Apagar a tarefa e o histórico?" />
      </form>
    </>
  );
}
