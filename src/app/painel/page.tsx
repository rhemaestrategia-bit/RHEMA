import { db } from "@/lib/db";
import { baseUrl, brl, dataBR, hojeISO, horaBR, limitesMes, mesAtual, waLink, FINALIZADAS, etapaNome } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import AtivarNotificacoes from "@/components/Notificacoes";
import { requireAdmin } from "@/lib/session";
import Avatar from "@/components/Avatar";
import Dobra from "@/components/Dobra";
import { numeracaoDoMes } from "@/lib/numeracao";
import { CampoData } from "@/components/Campos";
import { corCliente } from "@/lib/format";
import { Hourglass, Eye, AlertTriangle, Wallet, ChevronLeft, ChevronRight, Film, Image as Foto, GalleryHorizontal, Smartphone, CalendarClock, Video, ChevronDown, Bell, FileSignature, Handshake, UserCog, LayoutGrid, Gauge, CalendarDays } from "lucide-react";
import { decidirRenovacao, registrarContato } from "./actions-gestao";

export default async function MinhaSemana({ searchParams }: { searchParams: Promise<{ dia?: string; ver?: string; de?: string; ate?: string }> }) {
  const sp = await searchParams;
  const eu = await requireAdmin();
  const d = db();
  const hoje = hojeISO();
  const em7 = new Date(Date.now() + 7 * 864e5).toISOString();
  const { ini, prox } = limitesMes(mesAtual());
  const base = await baseUrl();

  const [{ data: tarefas }, { data: comps }, { data: cobr }, { data: editores }, { count: ativos }] = await Promise.all([
    d.from("tarefas").select("id,titulo,etapa,prazo,editor_id,token_aprovacao,cliente:clientes(id,nome,whatsapp,cor,logo_url),marca:marcas(nome)").not("etapa", "in", `(${FINALIZADAS.join(",")})`),
    d.from("compromissos").select("*,cliente:clientes(nome),marca:marcas(nome)").gte("inicio", new Date().toISOString().slice(0, 10)).lte("inicio", em7).order("inicio"),
    d.from("cobrancas").select("valor,status").gte("competencia", ini).lt("competencia", prox),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
    d.from("clientes").select("id", { count: "exact", head: true }).eq("status", "ativo"),
  ]);

  // Faixa da semana: segunda a domingo da semana atual
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia || "") ? sp.dia! : hoje;
  const base0 = new Date(ref + "T12:00:00Z");
  const seg = new Date(base0); seg.setUTCDate(base0.getUTCDate() - ((base0.getUTCDay() + 6) % 7));
  const iso = (x: string | undefined) => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
  const usaPeriodo = iso(sp.de) && iso(sp.ate) && sp.de! <= sp.ate!;
  const inicioP = usaPeriodo ? new Date(sp.de + "T12:00:00Z") : seg;
  const nDias = usaPeriodo ? Math.min(62, Math.round((new Date(sp.ate + "T12:00:00Z").getTime() - inicioP.getTime()) / 864e5) + 1) : 7;
  const diasSemana = Array.from({ length: nDias }, (_, i) => { const x = new Date(inicioP); x.setUTCDate(inicioP.getUTCDate() + i); return x.toISOString().slice(0, 10); });
  const fimP = diasSemana[diasSemana.length - 1];
  const [{ data: posts }, { data: compsSemana }, { data: progs }, { data: cliAtivos }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente:clientes(id,nome,cor,logo_url)").gte("data_publicacao", diasSemana[0]).lte("data_publicacao", fimP),
    d.from("compromissos").select("id,titulo,tipo,inicio,cliente:clientes(id,nome,cor,logo_url)").gte("inicio", diasSemana[0]).lte("inicio", fimP + "T23:59:59"),
    d.from("publicacoes").select("id,tipo,status,agendado_para,tarefa_id,cliente:clientes(id,nome,cor,logo_url)").neq("status", "cancelado").gte("agendado_para", `${diasSemana[0]}T03:00:00Z`).lte("agendado_para", `${fimP}T23:59:59-03:00`),
    d.from("clientes").select("id,nome,cor,logo_url,whatsapp").in("status", ["ativo", "onboarding"]),
  ]);
  const agoraD = new Date(); const em30d = new Date(Date.UTC(agoraD.getUTCFullYear(), agoraD.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
  const [{ data: proximas }, { data: progsFut }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente_id").or(`etapa.eq.aprovacao,and(data_publicacao.gte.${hoje},data_publicacao.lte.${em30d})`),
    d.from("publicacoes").select("id,tarefa_id,cliente_id,agendado_para,status").eq("status", "pendente").gte("agendado_para", new Date().toISOString()),
  ]);
  const desloca = (iso0: string, n: number) => { const x = new Date(iso0 + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const navega = (n: number) => usaPeriodo ? `/painel?de=${desloca(diasSemana[0], n * nDias)}&ate=${desloca(fimP, n * nDias)}` : `/painel?dia=${desloca(ref, n * 7)}`;
  const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));

  const em30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: vencendo }, { data: leadsAbertos }] = await Promise.all([
    d.from("contratos").select("id,titulo,fim,renovacao,cliente:clientes(id,nome,status)").in("status", ["ativo", "assinado"]).lte("fim", em30).order("fim"),
    d.from("leads").select("id,nome,empresa,atualizado_em").not("etapa", "in", "(ganho,perdido)").lt("atualizado_em", new Date(Date.now() - 14 * 864e5).toISOString()).order("atualizado_em").limit(8),
  ]);
  const contratosAlerta = (vencendo || []).filter((c: any) => c.renovacao !== "renovar" && c.cliente?.status !== "encerrado");
  const ts = tarefas || [];
  const aprovacao = ts.filter((t) => t.etapa === "aprovacao");
  const revisao = ts.filter((t) => t.etapa === "revisao");
  const ajustes = ts.filter((t) => t.etapa === "ajuste");
  const atrasadas = ts.filter((t) => t.prazo && t.prazo < hoje && !["aprovacao"].includes(t.etapa));
  const aReceber = (cobr || []).filter((c) => c.status === "aberto").reduce((a, c) => a + Number(c.valor), 0);
  const nomeEd = (id: string) => (editores || []).find((e) => e.id === id)?.nome || (editores || []).find((e) => e.id === id)?.email || "Sem editor";
  const porEditor = new Map<string, number>();
  ts.filter((t) => ["edicao", "ajuste"].includes(t.etapa)).forEach((t) => porEditor.set(t.editor_id || "", (porEditor.get(t.editor_id || "") || 0) + 1));

  const numeros = await numeracaoDoMes([...(proximas || []), ...((posts || []) as any[])] as any[]);
  /** Três situações só: a fazer (sem cor), para aprovar (amarelo) e pronto (verde). */
  const situacao = (lista: any[]) => lista.some((t) => t.etapa === "aprovacao" || t.etapa === "ajuste") ? "aprovar" : lista.every((t) => ["agendado", "publicado"].includes(t.etapa)) ? "pronto" : "fazer";
  const nomeSit: Record<string, string> = { fazer: "A fazer", aprovar: "Para aprovar", pronto: "Pronto" };

  return (
    <>
      <div className="titulo">
        <div>
          <p className="data">{!usaPeriodo && ref === hoje ? dataBR(hoje, { weekday: "long", day: "numeric", month: "long" }) : `${dataBR(diasSemana[0], { day: "2-digit", month: "2-digit" })} a ${dataBR(fimP, { day: "2-digit", month: "2-digit", year: "numeric" })}`}</p>
          <h1>Entregas dos clientes</h1>
        </div>
        <div className="row">
          <a className="icone-btn" href={navega(-1)} title="Período anterior" aria-label="Período anterior"><ChevronLeft /></a>
          <form className="row" style={{ gap: 6 }}><CampoData name="de" valor={diasSemana[0]} rotulo="De" /><CampoData name="ate" valor={fimP} rotulo="até" /><button className="btn sec sm">Atualizar</button></form>
          <a className="icone-btn" href={navega(1)} title="Próximo período" aria-label="Próximo período"><ChevronRight /></a>
          {(usaPeriodo || ref !== hoje) && <a className="btn sec sm" href="/painel">Esta semana</a>}
        </div>
      </div>

      <section className="semana" aria-label="Entregas da semana">
        {diasSemana.map((dia) => {
          const ps = (posts || []).filter((t: any) => t.data_publicacao === dia);
          const porCli = new Map<string, any[]>();
          for (const t of ps as any[]) porCli.set(t.cliente?.id, [...(porCli.get(t.cliente?.id) || []), t]);
          return (
            <div key={dia} className={`dia ${dia === hoje ? "hoje" : ""}`}>
              <div className="cab"><span>{dataBR(dia, { weekday: "short" }).replace(".", "")}</span><b>{dia.slice(8, 10)}</b></div>
              {ps.length > 0 ? (
                <div className="dia-av">
                  {[...porCli.values()].map((lista) => {
                    const c = lista[0].cliente; const st = situacao(lista);
                    return (
                      <a key={c?.id} href={`/painel/producao?cliente=${c?.id}`} className={`av-st ${st}`} title={`${c?.nome}: ${lista.length} post${lista.length > 1 ? "s" : ""}`}>
                        <Avatar c={c} size={28} />{lista.length > 1 && <em>{lista.length}</em>}
                      </a>
                    );
                  })}
                </div>
              ) : <span className="vazio">—</span>}
            </div>
          );
        })}
      </section>

      {(() => {
        const em = (iso: string) => Math.round((new Date(iso + "T12:00:00").getTime() - new Date(hoje + "T12:00:00").getTime()) / 864e5);
        const quando = (n: number) => n < 0 ? `atrasado ${-n}d` : n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;
        const icone = (f?: string) => { const x = (f || "").toLowerCase(); return x.includes("carross") ? GalleryHorizontal : x.includes("foto") ? Foto : x.includes("story") ? Smartphone : Film; };
        const corEtapa: Record<string, string> = { publicado: "#7ee2b8", agendado: "#2dd4bf", aprovacao: "#ffc857", ajuste: "#ff7a9c", revisao: "#e879f9", edicao: "#a78bfa", gravacao: "#ff9f6b", roteiro: "#5ecbff" };
        const nomeEt: Record<string, string> = { publicado: "publicado", agendado: "programado", aprovacao: "p/ aprovar", ajuste: "ajuste", revisao: "revisão", edicao: "edição", gravacao: "gravação", roteiro: "roteiro" };
        const linhas = (cliAtivos || []).map((c: any) => {
          const ts2 = (proximas || []).filter((t: any) => t.cliente_id === c.id);
          const aguardando = ts2.filter((t: any) => t.etapa === "aprovacao").sort((a: any, b: any) => (a.data_publicacao || "9").localeCompare(b.data_publicacao || "9"));
          const urg = aguardando.filter((t: any) => t.data_publicacao && em(t.data_publicacao) <= 3);
          const programados = (progsFut || []).filter((p: any) => p.cliente_id === c.id).length + ts2.filter((t: any) => t.etapa === "agendado").length;
          const producao = ts2.filter((t: any) => !["aprovacao", "agendado", "publicado"].includes(t.etapa)).length;
          const futuros = ts2.filter((t: any) => t.data_publicacao && t.data_publicacao >= hoje && t.etapa !== "publicado").sort((a: any, b: any) => a.data_publicacao.localeCompare(b.data_publicacao));
          const semana = (posts || []).filter((t: any) => t.cliente?.id === c.id);
          const peso = urg.length * 100 + aguardando.length * 10 + (futuros.length ? 0 : 5);
          return { c, aguardando, urg, programados, producao, futuros, semana, peso };
        }).sort((a, b) => b.peso - a.peso || a.c.nome.localeCompare(b.c.nome));
        const totAg = linhas.reduce((a, l) => a + l.aguardando.length, 0);
        const urgTot = linhas.reduce((a, l) => a + l.urg.length, 0);
        const link = `${base}/entrar?volta=/app/aprovacoes`;
        return (
          <section className="card">
            <div className="card-cab">
              <h2>Cronograma de posts</h2>
              <span className="row" style={{ gap: 6 }}>{urgTot > 0 && <span className="tag erro">{urgTot} urgente{urgTot > 1 ? "s" : ""}</span>}{totAg > 0 && <span className="tag warn">{totAg} para aprovar</span>}</span>
            </div>
            <div className="agendinha">
              {linhas.map(({ c, aguardando, urg, programados, producao, futuros, semana }) => {
                const n = aguardando.length;
                const prox = futuros[0];
                const datas = aguardando.filter((t: any) => t.data_publicacao).slice(0, 4).map((t: any) => dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })).join(", ");
                const msg = `Oi! Tem ${n} ${n === 1 ? "post esperando" : "posts esperando"} sua aprovação no app da Rhema 💜${datas ? ` (para ${datas})` : ""}. Aprovando hoje a gente já deixa tudo programado! Entre com seu código: ${link}`;
                return (
                  <details key={c.id} className={`ag-cli ${urg.length ? "urgente" : ""}`}>
                    <summary className="ag-linha">
                      <span className="cli"><Avatar c={c} size={30} /><b>{c.nome}</b></span>
                      <span className="ag-info">
                        {n > 0 && <span className={`tag ${urg.length ? "erro" : "warn"}`}>{n} para aprovar</span>}
                        {futuros.length > 0 && <span className="tag">{futuros.length} até {dataBR(em30d, { day: "2-digit", month: "2-digit" })}</span>}
                        {prox ? <span className="apagado" style={{ fontSize: 13 }}>próximo post {dataBR(prox.data_publicacao, { day: "2-digit", month: "2-digit" })} · {quando(em(prox.data_publicacao))}</span> : <span className="apagado" style={{ fontSize: 13 }}>sem posts programados</span>}
                      </span>
                      <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        {n > 0 && <a className="btn zap sm" target="_blank" href={waLink(c.whatsapp, msg)}>Cobrar</a>}
                        <ChevronDown size={18} className="seta" />
                      </span>
                    </summary>
                    <div className="ag-corpo">
                      <div className="ag-semana">
                        {diasSemana.map((dia) => {
                          const ps = semana.filter((t: any) => t.data_publicacao === dia);
                          return (
                            <div key={dia} className={`ag-dia ${dia === hoje ? "hoje" : ""}`}>
                              <span className="apagado">{dataBR(dia, { weekday: "short" }).replace(".", "")} {dia.slice(8, 10)}</span>
                              {(() => {
                                // Um cartão por formato no dia: "Criativo · 17" em vez de 17 linhas
                                const grupos = new Map<string, any[]>();
                                for (const t of ps as any[]) grupos.set(t.formato || "Post", [...(grupos.get(t.formato || "Post") || []), t]);
                                return [...grupos.entries()].map(([f, lista]) => {
                                  const I = icone(f); const st = situacao(lista);
                                  const nums = lista.map((t) => numeros.get(t.id)).filter(Boolean) as string[];
                                  const rot = lista.length === 1 ? (nums[0] || "") : `${lista.length} peças`;
                                  return (
                                    <a key={f} href={lista.length === 1 ? `/painel/tarefas/${lista[0].id}` : `/painel/producao?cliente=${c.id}`} className={`dia-peca st-${st}`} title={lista.map((t) => `${numeros.get(t.id) || ""} ${t.titulo}`).join("\n")}>
                                      <span className="dp-f"><I size={13} />{f.replace(" (anúncio)", "")}</span>
                                      {rot && <span className="dp-n">{rot}</span>}
                                    </a>
                                  );
                                });
                              })()}
                            </div>
                          );
                        })}
                      </div>
                      {futuros.length > 0 && (
                        <div className="stack" style={{ gap: 4 }}>
                          <span className="apagado" style={{ fontSize: 12 }}>Até {dataBR(em30d, { day: "2-digit", month: "2-digit" })} · {futuros.length} post{futuros.length === 1 ? "" : "s"}</span>
                          {[...futuros].sort((a: any, b: any) => a.data_publicacao.localeCompare(b.data_publicacao) || Number((numeros.get(a.id) || "0/").split("/")[0]) - Number((numeros.get(b.id) || "0/").split("/")[0])).slice(0, 40).map((t: any) => { const I = icone(t.formato); return (
                            <a key={t.id} href={`/painel/tarefas/${t.id}`} className="ag-item">
                              <b style={{ width: 52 }}>{dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })}</b>
                              <I size={14} className="apagado" />
                              <span className="ag-tit">{t.titulo}</span>{numeros.get(t.id) && <span className="num-mes">{numeros.get(t.id)}</span>}
                              <span className={`pt-st ${situacao([t])}`}>{nomeSit[situacao([t])]}</span>
                            </a>
                          ); })}
                        </div>
                      )}
                      <div className="row" style={{ gap: 6 }}>
                        <a href={`/painel/producao?cliente=${c.id}`} className="btn sec sm">Abrir produção</a>
                        <a href={`/painel/clientes/${c.id}?aba=conteudo`} className="btn sec sm">Cronograma</a>
                        {n > 0 && <CopyButton text={msg} label="Copiar cobrança" className="btn sec sm" />}
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
            <div className="legenda"><span><i style={{ background: "rgba(255,255,255,.3)" }} />a fazer</span><span><i style={{ background: "#ffc857" }} />para aprovar</span><span><i style={{ background: "#7ee2b8" }} />pronto (programado ou publicado)</span></div>
          </section>
        );
      })()}

      <AtivarNotificacoes compacto />


      <>
        <Dobra titulo="Com você" icone={<Eye />} resumo={<span className={`tag ${revisao.length ? "brand" : "ok"}`}>{revisao.length ? `${revisao.length} p/ revisar` : "nada"}</span>}>
          {revisao.length === 0 && <p className="muted">Nada para revisar.</p>}
          {revisao.map((t: any) => (
            <div key={t.id} className="linha-item">
              <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
              <span className="tag brand">Revisar</span>
            </div>
          ))}
        </Dobra>

        <Dobra titulo="Com a equipe" icone={<UserCog />} resumo={<span className={`tag ${atrasadas.length ? "erro" : "ok"}`}>{atrasadas.length ? `${atrasadas.length} atrasada${atrasadas.length > 1 ? "s" : ""}` : "em dia"}</span>}>
          {[...porEditor.entries()].map(([id, qtd]) => (
            <div key={id} className="linha-item"><span>{nomeEd(id)}</span><span className="tag">{qtd} em edição</span></div>
          ))}
          {ajustes.length > 0 && <p className="muted">{ajustes.length} peça(s) com ajuste pedido pelo cliente.</p>}
          {atrasadas.slice(0, 6).map((t: any) => (
            <div key={t.id} className="linha-item">
              <a href={`/painel/tarefas/${t.id}`} className="cli"><Avatar c={t.cliente} size={24} /><span>{t.titulo}</span></a>
              <span className="tag erro">{etapaNome(t.etapa)} · prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>
            </div>
          ))}
          {porEditor.size === 0 && atrasadas.length === 0 && <p className="muted">Tudo em dia.</p>}
        </Dobra>
      </>
    </>
  );
}
