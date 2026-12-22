import { notFound } from "next/navigation";
import BotaoIA from "@/components/BotaoIA";
import { db } from "@/lib/db";
import { baseUrl, dataBR, ETAPAS, horaBR, waLink, etapaCor, etapaNome } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import Confirm from "@/components/Confirm";
import Avatar from "@/components/Avatar";
import { ArrowLeft, FolderOpen, Film, MessageCircle, CheckCircle2 } from "lucide-react";
import { salvarTarefa, apagar, moverTarefa, enviarCapa } from "../../actions";
import ProgramarPost from "@/components/ProgramarPost";
import ListaPublicacoes from "@/components/ListaPublicacoes";
import { numeracaoDoMes } from "@/lib/numeracao";
import IdentidadeMarca from "@/components/IdentidadeMarca";
import { TIPOS_EDICAO, tipoEdicao } from "@/lib/editor";

export default async function Tarefa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pub?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const d = db();
  const { data: t } = await d.from("tarefas").select("*,cliente:clientes(id,nome,whatsapp,cor,logo_url,instagram_id,aprovacao_interna_ate)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: eventos }, { data: editores }, { data: marcas }, { data: servicos }] = await Promise.all([
    d.from("tarefa_eventos").select("*").eq("tarefa_id", id).order("criado_em", { ascending: false }),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("marcas").select("*").eq("cliente_id", t.cliente_id),
    d.from("servicos").select("id,nome").eq("ativo", true),
  ]);
  const link = `${await baseUrl()}/entrar?volta=/app/aprovacoes`;
  const { data: pubs } = await d.from("publicacoes").select("*").eq("tarefa_id", id).neq("status", "cancelado").order("agendado_para", { ascending: false });
  const idx = ETAPAS.findIndex((e) => e.id === t.etapa);
  const numero = (await numeracaoDoMes([t as any])).get(t.id);

  return (
    <>
      <div className="card-cab">
        <div className="stack" style={{ gap: 8 }}>
          <a href="/painel/producao" className="apagado row" style={{ gap: 4 }}><ArrowLeft size={14} />Produção</a>
          <h1>{t.titulo}{numero && <span className="tag brand" style={{ marginLeft: 10, verticalAlign: "middle", fontSize: 13 }} title="Post do mês">{t.formato ? `${t.formato} ` : ""}{numero}</span>}</h1>
          <a href={`/painel/clientes/${t.cliente?.id}`} className="cli"><Avatar c={t.cliente} size={26} /><span>{t.cliente?.nome}</span></a>
        </div>
        <div className="acoes">
          {t.drive_url && <a className="icone-btn" title="Pasta no Drive" aria-label="Pasta no Drive" target="_blank" href={t.drive_url}><FolderOpen /></a>}
          {t.arquivo_url && <a className="icone-btn" title="Arquivo editado" aria-label="Arquivo editado" target="_blank" href={t.arquivo_url}><Film /></a>}
          <a className="icone-btn zap" title="Pedir aprovação no WhatsApp" aria-label="Pedir aprovação no WhatsApp" target="_blank" href={waLink(t.cliente?.whatsapp, `Oi! Tem post novo esperando sua aprovação no app da Rhema 💜 ${link}`)}><MessageCircle /></a>
          <CopyButton text={link} label="Copiar link" className="btn sec sm" />
          <form action={apagar}>
            <input type="hidden" name="tabela" value="tarefas" /><input type="hidden" name="id" value={t.id} /><input type="hidden" name="volta" value="/painel/producao" />
            <Confirm titulo="Apagar peça" msg="Apagar esta peça e o histórico?" />
          </form>
        </div>
      </div>

      <nav className="etapas-linha" aria-label="Etapa">
        {ETAPAS.map((e, i) => (
          <form key={e.id} action={moverTarefa}>
            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="etapa" value={e.id} />
            <button className={`passo ${i < idx ? "feito" : ""} ${i === idx ? "atual" : ""}`} style={{ ["--e" as any]: e.cor }} title={`Mover para ${e.nome}`}>
              <span className="bola">{i < idx ? "✓" : i + 1}</span><span className="nome">{e.nome}</span>
            </button>
          </form>
        ))}
      </nav>
      {t.aprovado_em && <span className="tag ok" style={{ alignSelf: "flex-start" }}><CheckCircle2 size={14} />Aprovado em {dataBR(t.aprovado_em)} às {horaBR(t.aprovado_em)} por {t.aprovado_por}</span>}

      <form key={[t.etapa, t.editor_id, t.tipo_edicao, t.formato, t.data_publicacao, t.prazo, t.marca_id].join("|")} action={salvarTarefa} className="tarefa-grade">
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="etapa" value={t.etapa} />
        <section className="card">
          <label>Título<input name="titulo" defaultValue={t.titulo} required /></label>
          <div className="wide"><BotaoIA tipo="tema" tarefaId={t.id} /></div>
          <fieldset className="cal-campos">
            <legend>No calendário do cliente</legend>
            <label>Categoria<input name="categoria" defaultValue={t.categoria || ""} placeholder="Parceria, Dica, Bastidores..." /></label>
            <label>Detalhe<input name="detalhe" defaultValue={t.detalhe || ""} placeholder="Prof. Bárbara e Allan" /></label>
            <label>Etiqueta<input name="etiqueta" defaultValue={t.etiqueta || ""} placeholder="Collab Made in Brazil" /></label>
          </fieldset>
          <label>Briefing ou roteiro<textarea name="briefing" rows={5} defaultValue={t.briefing || ""} placeholder="O que precisa ter no vídeo, falas, referências..." /></label>
          <div className="wide"><BotaoIA tipo="roteiro" tarefaId={t.id} alvo="briefing" /></div>
          <label>Legenda <span className="apagado">(o cliente vê na aprovação)</span><textarea name="legenda" rows={5} defaultValue={t.legenda || ""} /></label>
          <div className="wide"><BotaoIA tipo="legenda" tarefaId={t.id} alvo="legenda" /></div>
          <div className="form">
            <label>1 · Material para editar (pasta do Drive)<input name="drive_url" defaultValue={t.drive_url || ""} placeholder="https://drive.google.com/..." /></label>
            <label>2 · Pasta de exportação (onde salvar o editado)<input name="pasta_exportar" defaultValue={t.pasta_exportar || ""} placeholder="https://drive.google.com/..." /></label>
            <label className="wide">3 · Link do vídeo final (o editor coloca ao entregar)<input name="arquivo_url" defaultValue={t.arquivo_url || ""} placeholder="Link do vídeo final" /></label>
          </div>
          <label>Recado para a equipe <span className="apagado">(vai para o histórico)</span><textarea name="nota" rows={2} /></label>
          <button className="btn">Salvar</button>
        </section>

        <aside className="stack" style={{ gap: 16 }}>
          {(() => { const mk = (marcas || []).find((m: any) => m.id === t.marca_id); return mk && (mk.cores || mk.fonte_titulo || mk.fonte_texto || mk.ficha || mk.logo_url) ? (
            <section className="card">
              <div className="cli">{mk.logo_url && <img src={mk.logo_url} alt="" className="avatar" style={{ width: 32, height: 32, objectFit: "cover" }} />}<h2 style={{ margin: 0 }}>{mk.nome}</h2></div>
              <IdentidadeMarca m={mk} compacta />
            </section>
          ) : null; })()}
          <section className="card">
            <h2>Detalhes</h2>
            <label>Editor<select name="editor_id" defaultValue={t.editor_id || ""}><option value="">Sem editor</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select></label>
            {t.editor_id && <a className="btn sec sm" style={{ alignSelf: "flex-start" }} href={`/editor?editor=${t.editor_id}&de=${t.prazo || t.data_publicacao || ""}`}>Ver como o editor vê</a>}
            <label>Tipo de edição (valor do editor)<select name="tipo_edicao" defaultValue={t.tipo_edicao || tipoEdicao(t)}>{TIPOS_EDICAO.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
            <label>Publica em<input type="date" name="data_publicacao" defaultValue={t.data_publicacao || ""} /></label>
            <label>Prazo da edição<input type="date" name="prazo" defaultValue={t.prazo || ""} /></label>
            <label>Formato<input name="formato" defaultValue={t.formato || ""} /></label>
            <label>Redes<input name="redes" defaultValue={t.redes || ""} /></label>
            <details className="mais">
              <summary>+ Marca e cobrança</summary>
              <div className="stack" style={{ gap: 12 }}>
                <label>Marca / escola<select name="marca_id" defaultValue={t.marca_id || ""}><option value="">Nenhuma</option>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
                <label>Serviço<select name="servico_id" defaultValue={t.servico_id || ""}><option value="">Nenhum</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
                <label>Preço para o cliente<input name="preco_cliente" inputMode="decimal" defaultValue={t.preco_cliente ?? ""} /></label>
                <label className="check"><input type="checkbox" name="extra" defaultChecked={t.extra} /> Fora da grade (extra)</label>
              </div>
            </details>
            <button className="btn sec">Salvar detalhes</button>
          </section>

          <section className="card">
            <h2>Histórico</h2>
            <ol className="linha-tempo">
              {(eventos || []).map((e) => (
                <li key={e.id} style={{ ["--e" as any]: e.tipo === "etapa" ? etapaCor((e.mensagem || "").replace("→ ", "").trim()) : "#c9a6f5" }}>
                  <span className="apagado">{dataBR(e.criado_em, { day: "2-digit", month: "2-digit" })} {horaBR(e.criado_em)}</span>
                  <span><b>{e.autor}</b> {e.tipo === "etapa" ? <>moveu para <b>{etapaNome((e.mensagem || "").replace("→ ", "").trim())}</b></> : e.mensagem}</span>
                </li>
              ))}
              {!eventos?.length && <li className="apagado">Sem registros ainda.</li>}
            </ol>
          </section>
        </aside>
      </form>

      <section className="card" id="publicar">
        <div className="card-cab"><h2>Publicar no Instagram</h2><a href="/painel/producao/programados" className="apagado">ver todos os programados</a></div>
        {sp.pub === "ok" && <span className="tag ok" style={{ alignSelf: "flex-start" }}>Programado. A plataforma publica sozinha no horário marcado.</span>}
        {sp.pub === "sem-arquivo" && <p className="erro">Escolha o arquivo final antes de programar.</p>}
        <ListaPublicacoes itens={pubs || []} volta={`/painel/tarefas/${id}#publicar`} />
        {!t.cliente?.instagram_id ? (
          <div className="vazio-box">Este cliente ainda não tem Instagram ligado. Ligue em Configurações → Meta para programar posts.</div>
        ) : (
          <>
            {!t.aprovado_em && (t.cliente?.aprovacao_interna_ate && t.data_publicacao && t.data_publicacao <= t.cliente.aprovacao_interna_ate
              ? <p className="muted">Aprovação pela Rhema neste período (cliente sem aprovar até {dataBR(t.cliente.aprovacao_interna_ate)}).</p>
              : <p className="muted">⚠️ Esta peça ainda não foi aprovada pelo cliente.</p>)}
            <ProgramarPost tarefaId={t.id} legenda={t.legenda || ""} dataSugerida={t.data_publicacao} formato={t.formato} pastaExportar={t.pasta_exportar} />
            <p className="apagado">Vídeo em MP4 (até 50 MB, ou até 1 GB com o R2 ligado), vertical 9:16 para Reels e Story. Foto em JPG. A publicação sai em até 5 minutos depois do horário marcado.</p>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-cab"><h2>Capa no feed do cliente</h2><span className="apagado">aparece na grade do mês no app dele</span></div>
        <div className="row" style={{ gap: 16, alignItems: "center" }}>
          <div className="feed" style={{ width: 120, gridTemplateColumns: "1fr" }}>
            <div className="post">{t.capa_url ? <img src={t.capa_url} alt="" /> : <span className="fmt">sem capa</span>}</div>
          </div>
          <form action={enviarCapa} className="row" style={{ flex: 1, minWidth: 240 }}>
            <input type="hidden" name="id" value={t.id} />
            <input type="file" name="capa" accept="image/*" required style={{ flex: 1, minWidth: 180 }} />
            <button className="btn sm">Enviar capa</button>
          </form>
        </div>
      </section>
    </>
  );
}
