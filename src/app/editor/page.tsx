import MarcaRhema from "@/components/MarcaRhema";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { brl, dataBR, hojeISO, limitesMes, mesAtual, nomeMes } from "@/lib/format";
import { listaCores } from "@/components/IdentidadeMarca";
import { Palette, FolderInput } from "lucide-react";
import IdentidadeMarca from "@/components/IdentidadeMarca";
import AtivarNotificacoes from "@/components/Notificacoes";
import { CampoData } from "@/components/Campos";
import { nomeTipo, tipoEdicao, valorEdicao } from "@/lib/editor";
import Entregar from "./Entregar";
import { ChevronLeft, ChevronRight, FolderOpen, CheckCircle2, Clock, Wallet, Film, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";
const FEITAS = ["revisao", "aprovacao", "ajuste", "agendado", "publicado"];

export default async function Editor({ searchParams }: { searchParams: Promise<{ de?: string; editor?: string; cliente?: string }> }) {
  const p = await requireStaff();
  const sp = await searchParams;
  const d = db();
  const editorId = p.papel === "admin" && sp.editor ? sp.editor : p.id;
  // Prévia para a admin: mostra as peças de um cliente como o editor veria
  const previa = p.papel === "admin" && sp.cliente ? sp.cliente : null;
  const extra = (sp.editor ? `&editor=${sp.editor}` : "") + (previa ? `&cliente=${previa}` : "");
  const hoje = hojeISO();
  // semana de segunda a sexta
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(sp.de || "") ? sp.de! : hoje;
  const r0 = new Date(ref + "T12:00:00Z");
  const seg = new Date(r0); seg.setUTCDate(r0.getUTCDate() - ((r0.getUTCDay() + 6) % 7));
  const dias = Array.from({ length: 5 }, (_, i) => { const x = new Date(seg); x.setUTCDate(seg.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  const desloca = (n: number) => { const x = new Date(seg); x.setUTCDate(seg.getUTCDate() + n * 7); return x.toISOString().slice(0, 10); };
  const mes = dias[2].slice(0, 7);
  const { ini, prox } = limitesMes(mes);
  const [{ data: ed }, { data: todas }, { data: valores }] = await Promise.all([
    d.from("perfis").select("id,nome,email").eq("id", editorId).maybeSingle(),
    d.from("tarefas").select("*,cliente:clientes(nome),marca:marcas(nome,cores,logo_url,drive_url,ficha,fonte_titulo,fonte_texto)").eq(previa ? "cliente_id" : "editor_id", previa || editorId).or(`and(prazo.gte.${ini},prazo.lt.${prox}),and(prazo.is.null,data_publicacao.gte.${ini},data_publicacao.lt.${prox}),and(editado_em.is.null,prazo.lt.${ini}),and(editado_em.gte.${ini},editado_em.lt.${prox})`),
    d.from("valores_editor").select("*").eq("editor_id", editorId),
  ]);
  const valoresUsados = previa && !(valores || []).length ? [{ editor_id: editorId, formato: "padrao", valor: 30 }, { editor_id: editorId, formato: "podcast", valor: 70 }, { editor_id: editorId, formato: "corte", valor: 20 }] : valores || [];
  const dia = (t: any) => t.prazo || t.data_publicacao;
  const feita = (t: any) => FEITAS.includes(t.etapa) || !!t.editado_em;
  const valor = (t: any) => t.valor_editor != null ? Number(t.valor_editor) : valorEdicao(t, editorId, valoresUsados);
  // O que já foi editado conta no mês da entrega (é quando o editor recebe); o resto, pelo dia previsto.
  const entregueNoMes = (t: any) => !!t.editado_em && t.editado_em.slice(0, 10) >= ini && t.editado_em.slice(0, 10) < prox;
  const doMes = (todas || []).filter((t: any) => (t.editado_em ? entregueNoMes(t) : dia(t) >= ini && dia(t) < prox));
  const editadas = doMes.filter(feita);
  const pendentes = doMes.filter((t) => !feita(t));
  const atrasadas = (todas || []).filter((t: any) => !feita(t) && dia(t) && dia(t) < hoje).sort((a: any, b: any) => dia(a).localeCompare(dia(b)));
  const aReceber = editadas.reduce((s, t) => s + valor(t), 0);
  const pct = doMes.length ? Math.round((editadas.length / doMes.length) * 100) : 0;
  const porTipo = new Map<string, { n: number; v: number }>();
  for (const t of editadas) { const k = nomeTipo(tipoEdicao(t)); const x = porTipo.get(k) || { n: 0, v: 0 }; x.n++; x.v += valor(t); porTipo.set(k, x); }

  const Cartao = ({ t }: { t: any }) => {
    const cor = listaCores(t.marca?.cores)[0] || "#a78bfa";
    const ok = feita(t);
    return (
      <div className={`ed-card ${ok ? "ok" : t.etapa === "ajuste" ? "ajuste" : dia(t) < hoje ? "atraso" : ""}`}>
        <div className="ed-escola" style={{ ["--c" as any]: cor }}>
          {t.marca?.logo_url ? <img src={t.marca.logo_url} alt="" /> : <i />}
          <span>{t.marca?.nome || t.cliente?.nome}</span>
        </div>
        <b className="ed-tit">{t.titulo}</b>
        <span className="ed-meta">{nomeTipo(tipoEdicao(t))} · {brl(valor(t))}</span>
        <span className="ed-meta">Entrega {dataBR(dia(t), { day: "2-digit", month: "2-digit" })}{t.data_publicacao && t.data_publicacao !== dia(t) ? ` · Pub ${dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })}` : ""}</span>
        {t.briefing && <details><summary className="ed-meta" style={{ cursor: "pointer" }}>Briefing</summary><p style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{t.briefing}</p></details>}
        <div className="ed-pastas">
          {t.drive_url ? <a className="ed-link" href={t.drive_url} target="_blank"><FolderOpen size={14} />1 · Material para editar</a> : <span className="ed-meta falta">1 · Material ainda não foi colocado</span>}
          {t.marca?.drive_url ? <a className="ed-link" href={t.marca.drive_url} target="_blank"><Palette size={14} />2 · Identidade da marca</a> : <span className="ed-meta">2 · Sem link da identidade</span>}
          {t.pasta_exportar ? <a className="ed-link verde" href={t.pasta_exportar} target="_blank"><FolderInput size={14} />3 · Exportar aqui</a> : <span className="ed-meta falta">3 · Pasta de exportação não definida</span>}
        </div>
        {t.marca && (t.marca.cores || t.marca.fonte_titulo || t.marca.ficha) && <details><summary className="ed-meta" style={{ cursor: "pointer" }}>Cores e fontes</summary><IdentidadeMarca m={t.marca} compacta /></details>}
        {ok ? (
          <>
            {t.arquivo_url && <a className="ed-link verde" href={t.arquivo_url} target="_blank"><CheckCircle2 size={14} />Vídeo final no Drive</a>}
            <span className="tag ok" style={{ alignSelf: "flex-start" }}>{t.etapa === "revisao" ? "Editado · em revisão" : t.etapa === "ajuste" ? "Ajuste pedido" : "Editado"}</span>
          </>
        ) : (
          <>
            {t.etapa === "ajuste" && <span className="tag warn" style={{ alignSelf: "flex-start" }}>Ajuste pedido</span>}
            <Entregar id={t.id} link={t.arquivo_url} />
          </>
        )}
      </div>
    );
  };

  return (
    <div className="ed-pagina">
      <div className="row between">
        <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
        <div className="row">
          {p.papel === "admin" && <a href="/painel" className="btn sec sm">Painel</a>}
          <a href="/sair" className="btn sec sm">Sair</a>
        </div>
      </div>
      {p.papel === "admin" && sp.editor && sp.editor !== p.id && (
        <div className="card" style={{ borderColor: "#a78bfa", padding: "10px 14px" }}>
          <b>Prévia: é exatamente assim que {ed?.nome || ed?.email} vê o painel.</b>{" "}
          <span className="muted">Os botões funcionam de verdade: "Marcar como editado" aqui conta como entrega dele.</span>{" "}
          <a href="/painel/config/equipe" className="ed-link">Voltar para a equipe</a>
        </div>
      )}
      <div className="titulo">
        <div><p className="data">{previa ? "Prévia do painel do editor" : `Editor: ${ed?.nome || ed?.email}`} · {nomeMes(mes)}</p><h1>Controle de edições</h1></div>
        <div className="row">
          <a className="icone-btn" href={`/editor?de=${desloca(-1)}${extra}`} aria-label="Semana anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}>{sp.editor && <input type="hidden" name="editor" value={sp.editor} />}{previa && <input type="hidden" name="cliente" value={previa} />}<CampoData name="de" valor={dias[0]} rotulo="Semana de" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={`/editor?de=${desloca(1)}${extra}`} aria-label="Próxima semana"><ChevronRight /></a>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span className="rot"><Film />Vídeos no mês</span><span className="big">{doMes.length}</span><span className="sub">planejados</span></div>
        <div className="kpi menta"><span className="rot"><CheckCircle2 />Editados</span><span className="big">{editadas.length}</span><span className="sub">{pct}% concluído</span></div>
        <div className="kpi ambar"><span className="rot"><Clock />Pendentes</span><span className="big">{pendentes.length}</span><span className="sub">{atrasadas.length ? `${atrasadas.length} atrasado(s)` : "em dia"}</span></div>
        <div className="kpi ceu"><span className="rot"><Wallet />A receber</span><span className="big">{brl(aReceber)}</span><span className="sub">{[...porTipo.entries()].map(([k, x]) => `${x.n} ${k.toLowerCase()}`).join(" · ") || "—"}</span></div>
      </div>
      <AtivarNotificacoes compacto />

      {atrasadas.length > 0 && (
        <section className="card">
          <h2 className="row" style={{ gap: 8 }}><AlertTriangle size={18} color="#ff7a9c" />Atrasados</h2>
          <div className="ed-semana" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>{atrasadas.map((t) => <Cartao key={t.id} t={t} />)}</div>
        </section>
      )}

      <div className="ed-semana">
        {dias.map((dd) => {
          const ts = (todas || []).filter((t: any) => dia(t) === dd);
          return (
            <div key={dd} className={`ed-dia ${dd === hoje ? "hoje" : ""}`}>
              <div className="ed-dia-cab"><b>{dataBR(dd, { weekday: "long" }).replace("-feira", "")}</b><span>{dd.slice(8, 10)}/{dd.slice(5, 7)}</span></div>
              {ts.map((t) => <Cartao key={t.id} t={t} />)}
              {!ts.length && <span className="vazio">Sem vídeos</span>}
              {ts.length > 0 && <span className="ed-meta" style={{ textAlign: "center" }}>{ts.filter(feita).length} de {ts.length} editados</span>}
            </div>
          );
        })}
      </div>

      {editadas.length > 0 && (
        <section className="card">
          <h2>Fechamento de {nomeMes(mes)}</h2>
          <div className="tablebox"><table>
            <thead><tr><th>Tipo</th><th>Vídeos</th><th>Total</th></tr></thead>
            <tbody>
              {[...porTipo.entries()].map(([k, x]) => <tr key={k}><td>{k}</td><td>{x.n}</td><td>{brl(x.v)}</td></tr>)}
              <tr><td><b>Total</b></td><td><b>{editadas.length}</b></td><td><b>{brl(aReceber)}</b></td></tr>
            </tbody>
          </table></div>
          <h3 style={{ marginTop: 16 }}>Vídeos entregues</h3>
          <div className="tablebox"><table>
            <thead><tr><th>Entregue</th><th>Cliente</th><th>Vídeo</th><th>Valor</th><th></th></tr></thead>
            <tbody>
              {[...editadas].sort((a: any, b: any) => String(dia(a)).localeCompare(String(dia(b)))).map((t: any) => (
                <tr key={t.id}>
                  <td>{t.editado_em ? dataBR(t.editado_em.slice(0, 10), { day: "2-digit", month: "2-digit" }) : "—"}</td>
                  <td>{t.marca?.nome || t.cliente?.nome}</td>
                  <td>{t.titulo}{t.data_publicacao ? <span className="apagado"> · pub {dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })}</span> : null}</td>
                  <td>{brl(valor(t))}</td>
                  <td>{t.arquivo_url ? <a className="ed-link verde" href={t.arquivo_url} target="_blank">Ver vídeo</a> : null}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}
