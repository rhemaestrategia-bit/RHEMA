import { numeracaoDoMes } from "@/lib/numeracao";
import { db } from "@/lib/db";
import { ETAPAS, hojeISO, corCliente, iniciais, dataBR } from "@/lib/format";
import Quadro, { type Card } from "@/components/Quadro";
import Janela from "@/components/Janela";
import Seletor from "@/components/Seletor";
import { Plus, CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import SemanaQuadro from "@/components/SemanaQuadro";
import { CampoData, CampoMes } from "@/components/Campos";
import MarcarTodas from "@/components/MarcarTodas";
import { criarTarefa, moverEtapa, atribuirEditorLote } from "../actions";

const FILTROS: [string, string][] = [["", "Tudo"], ["editar", "Para editar"], ["revisar", "Para revisar"], ["aprovacao", "Com o cliente"], ["atrasados", "Atrasados"]];

export default async function Producao({ searchParams }: { searchParams: Promise<{ cliente?: string; tudo?: string; f?: string; nova?: string; futuro?: string; ver?: string; de?: string; mes?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  const ver = sp.ver === "etapas" || sp.ver === "editores" ? sp.ver : "semana";
  // semana (segunda a domingo) para a visão em colunas
  const r0 = new Date((/^\d{4}-\d{2}-\d{2}$/.test(sp.de || "") ? sp.de! : hoje) + "T12:00:00Z");
  const seg = new Date(r0); seg.setUTCDate(r0.getUTCDate() - ((r0.getUTCDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => { const x = new Date(seg); x.setUTCDate(seg.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  const desloca = (n: number) => { const x = new Date(seg); x.setUTCDate(seg.getUTCDate() + n * 7); return x.toISOString().slice(0, 10); };
  const mesDist = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : (() => { const a = new Date(); return new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + (a.getUTCDate() > 20 ? 1 : 0), 1)).toISOString().slice(0, 7); })();
  let q = d.from("tarefas").select("id,titulo,etapa,prazo,data_publicacao,editor_id,editado_em,extra,formato,redes,drive_url,arquivo_url,cliente:clientes(id,nome,cor,logo_url),marca:marcas(nome,cores)").order("data_publicacao", { ascending: true, nullsFirst: false });
  if (ver === "semana") q = q.gte("data_publicacao", dias[0]).lte("data_publicacao", dias[6]);
  if (ver === "editores") { const [a, m] = mesDist.split("-").map(Number); q = q.gte("data_publicacao", `${mesDist}-01`).lt("data_publicacao", new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10)).is("editado_em", null).not("etapa", "in", "(agendado,publicado)"); }
  if (sp.cliente) q = q.eq("cliente_id", sp.cliente);
  if (sp.f === "editar") q = q.in("etapa", ["edicao", "ajuste"]);
  if (sp.f === "aprovacao") q = q.eq("etapa", "aprovacao");
  if (sp.f === "revisar") q = q.eq("etapa", "revisao");
  if (sp.f === "atrasados") q = q.lt("prazo", hoje).not("etapa", "in", "(aprovacao,agendado,publicado)");
  if (ver === "etapas" && !sp.futuro) {
    const agora = new Date(); const limite = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
    q = q.or(`data_publicacao.is.null,data_publicacao.lte.${limite}`);
  }
  if (ver === "etapas" && !sp.tudo) {
    const corte = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
    q = q.or(`etapa.neq.publicado,data_publicacao.gte.${corte}`);
  }
  const [{ data: tarefas }, { data: clientes }, { data: editores }, { data: marcas }, { data: servicos }] = await Promise.all([
    q,
    d.from("clientes").select("id,nome,cor,logo_url").neq("status", "encerrado").order("nome"),
    d.from("perfis").select("id,nome,email").eq("ativo", true).order("nome"),
    d.from("marcas").select("id,nome,cliente_id").order("nome"),
    d.from("servicos").select("id,nome,preco").eq("ativo", true).order("nome"),
  ]);
  const edNome = (id: string | null) => { const e = (editores || []).find((x) => x.id === id); return e ? e.nome || e.email.split("@")[0] : null; };
  const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
  const numeros = await numeracaoDoMes((tarefas || []) as any[]);
  // Em cada coluna: agrupado por cliente, e dentro do cliente na ordem do mês (1/8, 2/8...)
  const ordem = (t: any) => Number((numeros.get(t.id) || "999/").split("/")[0]);
  (tarefas || []).sort((a: any, b: any) =>
    (a.cliente?.nome || "").localeCompare(b.cliente?.nome || "") ||
    (a.data_publicacao || "9999").slice(0, 7).localeCompare((b.data_publicacao || "9999").slice(0, 7)) ||
    (a.formato || "").localeCompare(b.formato || "") ||
    ordem(a) - ordem(b));
  const cards: Card[] = (tarefas || []).map((t: any) => {
    const atrasada = !!(t.prazo && t.prazo < hoje && !["aprovacao", "agendado", "publicado"].includes(t.etapa));
    return {
      id: t.id, titulo: t.titulo, etapa: t.etapa, href: `/painel/tarefas/${t.id}`,
      topo: t.cliente?.nome || "", cor: corCliente(t.cliente), logo: t.cliente?.logo_url, ini: iniciais(t.cliente?.nome),
      pessoa: edNome(t.editor_id), alerta: atrasada,
      tags: [t.formato && { txt: numeros.get(t.id) ? `${t.formato} ${numeros.get(t.id)}` : t.formato }, t.data_publicacao && { txt: dm(t.data_publicacao) }, atrasada && { txt: "Atrasada", cls: "erro" }, t.extra && { txt: "Extra", cls: "warn" }].filter(Boolean) as { txt: string; cls?: string }[],
    };
  });
  const url = (o: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(Object.entries({ cliente: sp.cliente, f: sp.f, ver: ver === "semana" ? undefined : ver, de: sp.de, mes: sp.mes, ...o }).filter(([, v]) => v) as [string, string][]).toString();
    return `/painel/producao${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <div className="titulo">
        <h1>Produção</h1>
        <div className="row">
        <a className="btn sec" href="/painel/producao/programados"><CalendarClock />Programados</a>
        <Janela titulo="Novo post avulso" abrir={!!sp.nova} aoFechar={sp.nova ? "/painel/producao" : undefined} botao={<><Plus />Novo post</>}>
          <p className="muted" style={{ marginTop: 0 }}>Para montar o mês inteiro com as pastas de cada post, use <b>Clientes → cliente → Cronograma</b>. Aqui é só para um post solto.</p>
          <form action={criarTarefa} className="form">
            <label>Cliente
              <select name="cliente_id" required defaultValue={sp.cliente || ""}>
                <option value="" disabled>Escolha</option>
                {(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label>Título<input name="titulo" required placeholder="Ex.: Vídeo de Natal" /></label>
            <label>Formato
              <select name="formato" defaultValue="Vídeo">{["Vídeo", "Foto", "Carrossel", "Story", "Gravação"].map((f) => <option key={f}>{f}</option>)}</select>
            </label>
            <label>Publica em<input type="date" name="data_publicacao" /></label>
            <label>Editor
              <select name="editor_id" defaultValue=""><option value="">Sem editor</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select>
            </label>
            <details className="mais">
              <summary>+ Mais detalhes</summary>
              <div className="form">
                <label>Marca / escola
                  <select name="marca_id" defaultValue=""><option value="">Nenhuma</option>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{(clientes || []).find((c) => c.id === m.cliente_id)?.nome} › {m.nome}</option>)}</select>
                </label>
                <label>Redes<input name="redes" placeholder="Instagram + TikTok" /></label>
                <label>Prazo da edição<input type="date" name="prazo" /></label>
                <label>Serviço cobrado<select name="servico_id" defaultValue=""><option value="">Nenhum</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
                <label>Preço para o cliente<input name="preco_cliente" inputMode="decimal" placeholder="R$" /></label>
                <label className="wide">Pasta no Drive<input name="drive_url" placeholder="https://drive.google.com/..." /></label>
                <label className="wide">Briefing ou roteiro<textarea name="briefing" rows={3} /></label>
                <label className="check"><input type="checkbox" name="extra" /> Fora da grade (extra)</label>
              </div>
            </details>
            <button className="btn wide">Criar peça</button>
          </form>
        </Janela>
        </div>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10 }}>
          <Seletor clientes={clientes || []} atual={sp.cliente} href={(id) => url({ cliente: id })} />
          <nav className="subtabs">
            {FILTROS.map(([k, nome]) => <a key={k} href={url({ f: k || undefined })} className={(sp.f || "") === k ? "on" : ""}>{nome}</a>)}
          </nav>
        </div>
      </div>

      <nav className="subtabs">
        <a href={url({ ver: undefined })} className={ver === "semana" ? "on" : ""}>Semana</a>
        <a href={url({ ver: "etapas" })} className={ver === "etapas" ? "on" : ""}>Etapas</a>
        <a href={url({ ver: "editores" })} className={ver === "editores" ? "on" : ""}>Distribuir edições</a>
      </nav>

      {ver === "semana" && <>
        <div className="row" style={{ gap: 8 }}>
          <a className="icone-btn" href={url({ de: desloca(-1) })} aria-label="Semana anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}>{sp.cliente && <input type="hidden" name="cliente" value={sp.cliente} />}{sp.f && <input type="hidden" name="f" value={sp.f} />}<CampoData name="de" valor={dias[0]} rotulo="Semana de" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={url({ de: desloca(1) })} aria-label="Próxima semana"><ChevronRight /></a>
          <span className="apagado">{dataBR(dias[0], { day: "2-digit", month: "2-digit" })} a {dataBR(dias[6], { day: "2-digit", month: "2-digit" })} · {(tarefas || []).length} peças</span>
        </div>
        <SemanaQuadro dias={dias} tarefas={tarefas || []} numeros={numeros} hoje={hoje} editores={new Map((editores || []).map((e) => [e.id, e.nome || e.email.split("@")[0]]))} />
        <div className="legenda"><span><i style={{ background: "rgba(255,255,255,.3)" }} />a fazer</span><span><i style={{ background: "#e879f9" }} />para revisar</span><span><i style={{ background: "#ffc857" }} />com o cliente</span><span><i style={{ background: "#7ee2b8" }} />pronto</span></div>
      </>}

      {ver === "editores" && (
        <section className="card">
          <div className="card-cab">
            <h2>Quem edita cada peça</h2>
            <form className="row" style={{ gap: 6 }}>{sp.cliente && <input type="hidden" name="cliente" value={sp.cliente} />}<input type="hidden" name="ver" value="editores" /><CampoMes name="mes" valor={mesDist} rotulo="Mês" /><button className="btn sec sm">Atualizar</button></form>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>Marque as peças e escolha o editor. Só as peças dele entram no painel e no pagamento dele.</p>
          <form action={atribuirEditorLote} className="stack" style={{ gap: 10 }}>
            <input type="hidden" name="volta" value={url({})} />
            <div className="row" style={{ gap: 8, position: "sticky", top: 0, zIndex: 2, background: "var(--noite)", padding: "6px 0" }}>
              <select name="editor_id" required defaultValue="" style={{ maxWidth: 240 }}><option value="" disabled>Escolher editor</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}<option value="nenhum">Tirar o editor</option></select>
              <button className="btn">Atribuir às marcadas</button>
              <MarcarTodas />
            </div>
            {(() => {
              const grupos = new Map<string, any[]>();
              for (const t of (tarefas || []) as any[]) { const k = `${t.cliente?.nome || ""}${t.marca?.nome && t.marca.nome !== t.cliente?.nome ? ` · ${t.marca.nome}` : ""}`; grupos.set(k, [...(grupos.get(k) || []), t]); }
              if (!grupos.size) return <div className="vazio-box">Nenhuma peça para editar neste mês{sp.cliente ? " deste cliente" : ""}.</div>;
              return [...grupos.entries()].map(([k, ts]) => (
                <div key={k} className="dist-grupo">
                  <b>{k} <span className="apagado">({ts.length})</span></b>
                  {ts.map((t) => (
                    <label key={t.id} className="dist-linha">
                      <input type="checkbox" name="ids" value={t.id} style={{ width: "auto" }} />
                      <span className="apagado" style={{ width: 44 }}>{dm(t.data_publicacao)}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>{t.titulo}</span>
                      <span className="num-mes">{t.formato}{numeros.get(t.id) ? ` ${numeros.get(t.id)}` : ""}</span>
                      <span className={`tag ${t.editor_id ? "brand" : ""}`}>{edNome(t.editor_id) || "sem editor"}</span>
                    </label>
                  ))}
                </div>
              ));
            })()}
          </form>
        </section>
      )}

      {ver === "etapas" && <><Quadro cards={cards} etapas={ETAPAS} mover={moverEtapa} />
      <div className="row" style={{ gap: 16 }}>
        <a href={sp.futuro ? url({ futuro: undefined }) : url({ futuro: "1" })} className="apagado">{sp.futuro ? "Mostrar só até o fim do mês que vem" : "Mostrar o cronograma inteiro (meses à frente)"}</a>
        <a href={sp.tudo ? url({ tudo: undefined }) : url({ tudo: "1" })} className="apagado">{sp.tudo ? "Esconder publicados antigos" : "Mostrar publicados antigos"}</a>
      </div></>}
    </>
  );
}
