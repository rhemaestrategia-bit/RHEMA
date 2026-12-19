import { db } from "@/lib/db";
import BotaoIA from "@/components/BotaoIA";
import { dataBR, horaBR, limitesMes, nomeMes, etapaNome, FINALIZADAS } from "@/lib/format";
import { numeracaoDoMes } from "@/lib/numeracao";
import { googleConectado } from "@/lib/google";
import { CampoMes } from "@/components/Campos";
import Confirm from "@/components/Confirm";
import { salvarPostCronograma, criarPostCronograma, criarPastasPost, gerarMesCronograma, apagar } from "../../actions";
import { FolderOpen, FolderInput, Palette, Plus, Wand2, ChevronLeft, ChevronRight, FolderPlus, AlertTriangle, CheckCircle2, ExternalLink, CalendarClock } from "lucide-react";

/** Cronograma do cliente montado post por post: o que publica em cada dia e as pastas que o editor usa. */
export default async function Cronograma({ c, mes, marcas, grade, sp }: { c: any; mes: string; marcas: any[]; grade: any[]; sp: Record<string, string | undefined> }) {
  const d = db();
  const { ini, prox } = limitesMes(mes);
  const [y, m] = mes.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const [{ data: ts }, drive, { data: pubs }] = await Promise.all([
    d.from("tarefas").select("*,marca:marcas(id,nome,drive_url)").eq("cliente_id", c.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
    googleConectado().catch(() => null),
    d.from("publicacoes").select("tarefa_id,status,agendado_para").eq("cliente_id", c.id).neq("status", "cancelado").gte("agendado_para", `${ini}T00:00:00Z`).lt("agendado_para", `${prox}T12:00:00Z`),
  ]);
  const pubDe = (id: string) => (pubs || []).find((x: any) => x.tarefa_id === id);
  const posts = (ts || []) as any[];
  const numeros = await numeracaoDoMes(posts);
  const ord = [...posts].sort((a, b) => a.data_publicacao.localeCompare(b.data_publicacao) || Number((numeros.get(a.id) || "0/").split("/")[0]) - Number((numeros.get(b.id) || "0/").split("/")[0]));
  const semMaterial = posts.filter((t) => !t.drive_url).length;
  const semExportar = posts.filter((t) => !t.pasta_exportar).length;
  const varias = marcas.length > 1;
  const volta = `/painel/clientes/${c.id}?aba=cronograma&mes=${mes}`;
  const temTitulo = (t: any) => !/·\s*\d{2}\/\d{2}$/.test(t.titulo);

  return (
    <>
      <section className="card">
        <div className="card-cab" style={{ flexWrap: "wrap", gap: 10 }}>
          <h2 style={{ margin: 0 }}>Cronograma de {nomeMes(mes).split(" ")[0]}</h2>
          <div className="row" style={{ gap: 6 }}>
            <a className="icone-btn" href={`${volta.replace(`mes=${mes}`, `mes=${mesDe(-1)}`)}`} aria-label="Mês anterior"><ChevronLeft /></a>
            <form className="row" style={{ gap: 6 }}><input type="hidden" name="aba" value="cronograma" /><CampoMes name="mes" valor={mes} /><button className="btn sec sm">Atualizar</button></form>
            <a className="icone-btn" href={`${volta.replace(`mes=${mes}`, `mes=${mesDe(1)}`)}`} aria-label="Próximo mês"><ChevronRight /></a>
          </div>
        </div>
        <p className="muted" style={{ margin: 0 }}>Monte aqui o mês do cliente: o que sai em cada dia e as pastas do Drive de cada post. O editor recebe exatamente esses links, e tudo aparece também em Entregas e Produção.</p>
        <div className="cr-resumo">
          <span><b>{posts.length}</b> posts</span>
          <span className={semMaterial ? "falta" : "ok"}>{semMaterial ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}<b>{semMaterial}</b> sem pasta do material</span>
          <span className={semExportar ? "falta" : "ok"}>{semExportar ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}<b>{semExportar}</b> sem pasta de exportação</span>
        </div>
        {sp.gerou && <span className="tag ok" style={{ alignSelf: "flex-start" }}>{sp.gerou} {sp.gerou === "1" ? "post criado" : "posts criados"} pela grade</span>}
        {sp.erro === "link" && <p className="erro">Cole o link inteiro, começando com https://</p>}
        {sp.erro === "drive" && <p className="erro">Não consegui criar as pastas: conecte o Google em Configurações → Integrações.</p>}
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <form action={gerarMesCronograma}><input type="hidden" name="cliente_id" value={c.id} /><input type="hidden" name="mes" value={mes} /><button className="btn sm" disabled={!grade.length} title={grade.length ? "" : "Cadastre a grade semanal em Grade e marcas"}><Wand2 size={15} />Criar os posts de {nomeMes(mes).split(" ")[0]} pela grade</button></form>
          <a className="btn sec sm" href="#novo-post"><Plus size={15} />Post fora da grade</a>
          <a className="btn sec sm" href={`/calendario/${c.id}?mes=${mes}`} target="_blank">Ver como o cliente vê (PDF)</a>
        </div>
        {posts.some((t) => !temTitulo(t)) && <BotaoIA tipo="pautas" clienteId={c.id} mes={mes} />}
        {sp.pautas && <span className="tag ok" style={{ alignSelf: "flex-start" }}>{sp.pautas} temas aplicados</span>}
        <p className="apagado" style={{ margin: 0, fontSize: 13 }}>{drive ? <>Drive conectado ({drive.email || "conta da Rhema"}). Cada post novo ganha a pasta <b>{c.nome} / Vídeos / {mes.slice(5, 7)} · {nomeMes(mes).split(" ")[0].replace(/^./, (l: string) => l.toUpperCase())} {mes.slice(0, 4)} / Reels 1 · dd-mm</b>, com a subpasta <b>Exportação</b> dentro.{c.drive_url && <> <a href={c.drive_url} target="_blank">Abrir a pasta do cliente</a></>}</> : "Conecte o Google em Configurações → Integrações para a plataforma criar as pastas no Drive sozinha. Ou cole os links à mão em cada post."}</p>
      </section>

      <section className="card cr-marca">
        <h3 className="row" style={{ gap: 8, margin: 0 }}><Palette size={17} />Identidade da marca <span className="apagado" style={{ fontWeight: 400, fontSize: 13 }}>(vale para todos os posts{varias ? " da escola" : ""})</span></h3>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {marcas.map((mk) => mk.drive_url
            ? <a key={mk.id} className="btn sec sm" href={mk.drive_url} target="_blank"><Palette size={14} />{mk.nome}</a>
            : <a key={mk.id} className="btn sec sm falta" href={`/painel/clientes/${c.id}?aba=conteudo`}><AlertTriangle size={14} />{mk.nome}: falta o link</a>)}
          {!marcas.length && <a className="btn sec sm" href={`/painel/clientes/${c.id}?aba=conteudo`}>Cadastrar marca e link da identidade</a>}
        </div>
      </section>

      <div className="cr-lista">
        {ord.map((t) => {
          const num = numeros.get(t.id);
          const salvo = sp.salvo === t.id || sp.pastas === t.id;
          return (
            <form key={`${t.id}-${t.data_publicacao}-${t.drive_url}-${t.pasta_exportar}-${t.titulo}`} action={salvarPostCronograma} className={`cr-post ${salvo ? "salvo" : ""}`} id={`p-${t.id}`}>
              <input type="hidden" name="id" value={t.id} /><input type="hidden" name="cliente_id" value={c.id} /><input type="hidden" name="mes" value={mes} />
              <div className="cr-topo">
                <span className="cr-num">{num ? `Post ${num}` : "Post"}</span>
                <span className="cr-dia">{dataBR(t.data_publicacao, { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
                <span className={`tag ${FINALIZADAS.includes(t.etapa) ? "ok" : t.etapa === "aprovacao" ? "warn" : ""}`}>{etapaNome(t.etapa)}</span>
                {salvo && <span className="tag ok"><CheckCircle2 size={12} /> salvo</span>}
                <a href={`/painel/tarefas/${t.id}`} className="apagado cr-abrir">abrir peça <ExternalLink size={12} /></a>
              </div>
              <div className="cr-campos">
                <label>Data<input type="date" name="data_publicacao" defaultValue={t.data_publicacao} required /></label>
                <label>Formato<input name="formato" defaultValue={t.formato || ""} placeholder="Reels" /></label>
                {varias && <label>Escola / marca<select name="marca_id" defaultValue={t.marca_id || ""}><option value="">—</option>{marcas.map((mk) => <option key={mk.id} value={mk.id}>{mk.nome}</option>)}</select></label>}
                <label className="largo">Tema do post<input name="titulo" defaultValue={temTitulo(t) ? t.titulo : ""} placeholder="Ex.: Uma música em dois instrumentos" /></label>
                <div className="largo"><BotaoIA tipo="tema" tarefaId={t.id} /></div>
                <label>Categoria<input name="categoria" defaultValue={t.categoria || ""} placeholder="Parceria, Dica..." /></label>
                <label>Detalhe<input name="detalhe" defaultValue={t.detalhe || ""} placeholder="Prof. Bárbara e Allan" /></label>
                <label>Etiqueta<input name="etiqueta" defaultValue={t.etiqueta || ""} placeholder="Collab Made in Brazil" /></label>
              </div>
              <div className="cr-pastas">
                <label className={t.drive_url ? "" : "vazio"}>
                  <span><FolderOpen size={15} /><b>1 · Material para editar</b> <em>a pasta do vídeo, com os brutos</em></span>
                  <span className="cr-link"><input name="drive_url" defaultValue={t.drive_url || ""} placeholder="Cole o link da pasta do Drive" />{t.drive_url && <a href={t.drive_url} target="_blank" className="icone-btn sm" aria-label="Abrir pasta do material"><ExternalLink /></a>}</span>
                </label>
                <label className={t.pasta_exportar ? "" : "vazio"}>
                  <span><FolderInput size={15} /><b>2 · Pasta de exportação</b> <em>a subpasta Exportação, onde o editor salva o editado</em></span>
                  <span className="cr-link"><input name="pasta_exportar" defaultValue={t.pasta_exportar || ""} placeholder="Cole o link da pasta do Drive" />{t.pasta_exportar && <a href={t.pasta_exportar} target="_blank" className="icone-btn sm" aria-label="Abrir pasta de exportação"><ExternalLink /></a>}</span>
                </label>
              </div>
              <details className="cr-brief"><summary>Briefing / roteiro {t.briefing ? "✓" : ""}</summary><textarea name="briefing" rows={4} defaultValue={t.briefing || ""} placeholder="O que precisa ter no vídeo, falas, referências..." /><BotaoIA tipo="roteiro" tarefaId={t.id} alvo="briefing" /></details>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button className="btn sm">Salvar post</button>
                {drive && (!t.drive_url || !t.pasta_exportar) && <button className="btn sec sm" formAction={criarPastasPost}><FolderPlus size={14} />Criar as pastas no Drive</button>}
                {(() => { const pb = pubDe(t.id); if (pb) return <a className="btn sec sm" href={`/painel/tarefas/${t.id}#publicar`}><CalendarClock size={14} />{pb.status === "publicado" ? "Publicado" : `Programado ${dataBR(pb.agendado_para, { day: "2-digit", month: "2-digit" })} às ${horaBR(pb.agendado_para)}`}</a>;
                  if (["aprovacao", "agendado", "revisao"].includes(t.etapa) || t.arquivo_url) return <a className="btn sm cr-programar" href={`/painel/tarefas/${t.id}#publicar`}><CalendarClock size={14} />Programar</a>;
                  return null; })()}
              </div>
            </form>
          );
        })}
        {!ord.length && <div className="vazio-box">Nenhum post em {nomeMes(mes).split(" ")[0]} ainda. Crie pela grade ou adicione abaixo.</div>}
      </div>

      <section className="card" id="novo-post">
        <h2 style={{ margin: 0 }}>Post fora da grade</h2>
        <form action={criarPostCronograma} className="form">
          <input type="hidden" name="cliente_id" value={c.id} />
          <label>Data<input type="date" name="data_publicacao" defaultValue={`${mes}-01`} required /></label>
          <label>Formato<input name="formato" placeholder="Reels" required /></label>
          {marcas.length > 0 && <label>Escola / marca<select name="marca_id" defaultValue={marcas[0]?.id}>{marcas.map((mk) => <option key={mk.id} value={mk.id}>{mk.nome}</option>)}</select></label>}
          <label className="wide">Tema do post<input name="titulo" placeholder="Ex.: Convite para a Audição Geral" /></label>
          <button className="btn">Adicionar ao cronograma</button>
        </form>
      </section>
    </>
  );
}
