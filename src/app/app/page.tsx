import { db } from "@/lib/db";
import { logoRhema } from "@/lib/marca";
import Avatar from "@/components/Avatar";
import { requireCliente } from "@/lib/session";
import { dataBR, horaBR, limitesMes, mesAtual, nomeMes, statusCliente, FINALIZADAS } from "@/lib/format";
import AtivarNotificacoes from "@/components/Notificacoes";
import Retrospectiva from "@/components/Retrospectiva";
import AvaliarMes from "@/components/AvaliarMes";
import { contratoDoCliente, aceitePendente } from "@/lib/contrato";
import { ScrollText, FileText } from "lucide-react";
import CronogramaMes from "@/components/CronogramaMes";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ cron?: string }> }) {
  const c = await requireCliente();
  const sp = await searchParams;
  const mesCron = /^\d{4}-\d{2}$/.test(sp.cron || "") ? sp.cron! : (mesAtual() < "2027-01" ? "2027-01" : mesAtual());
  const d = db();
  const mes = mesAtual();
  const { ini, prox } = limitesMes(mes);
  const [{ data: pend }, { data: doMes }, { data: comp }] = await Promise.all([
    d.from("tarefas").select("titulo,token_aprovacao,data_publicacao,marca:marcas(nome)").eq("cliente_id", c.id).eq("etapa", "aprovacao").order("data_publicacao"),
    d.from("tarefas").select("titulo,etapa,data_publicacao,formato,redes,extra,marca:marcas(nome)").eq("cliente_id", c.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
    d.from("compromissos").select("*").eq("cliente_id", c.id).gte("inicio", new Date().toISOString()).order("inicio").limit(1),
  ]);
  const plano = (doMes || []).filter((t) => !t.extra);
  const feitas = plano.filter((t) => FINALIZADAS.includes(t.etapa)).length;
  const pct = plano.length ? Math.round((feitas / plano.length) * 100) : 0;
  const porFormato = new Map<string, [number, number]>();
  plano.forEach((t) => {
    const k = t.formato || "Conteúdo";
    const [a, b] = porFormato.get(k) || [0, 0];
    porFormato.set(k, [a + (FINALIZADAS.includes(t.etapa) ? 1 : 0), b + 1]);
  });
  const hoje = new Date().toISOString().slice(0, 10);
  const proximos = (doMes || []).filter((t) => t.data_publicacao >= hoje).slice(0, 4);
  const parceira = c.tipo === "parceira";
  const [ya, ym] = mes.split("-").map(Number);
  const mesAnterior = new Date(Date.UTC(ya, ym - 2, 1)).toISOString().slice(0, 7);
  const logoR = await logoRhema().catch(() => null);
  const { data: aval } = await d.from("avaliacoes").select("nota").eq("cliente_id", c.id).eq("mes", mesAnterior).maybeSingle();
  const nomeAnt = nomeMes(mesAnterior).split(" ")[0];
  const contrato = await contratoDoCliente(c.id).catch(() => null);

  return (
    <>
      <div className="row between">
        <div className="brandmark row" style={{ fontSize: 24, gap: 10 }}>{logoR && <img src={logoR} alt="" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover" }} />}Rhema</div>
        <span className="tag">{nomeMes(mes)}</span>
      </div>
      <h1 style={{ fontSize: 34, display: "flex", alignItems: "center", gap: 12 }}><Avatar c={c} size={44} />Olá, {(c.contato_nome || c.nome).split(" ")[0]}</h1>

      {(pend || []).length > 0 && (
        <a className="banner" href={"/app/aprovacoes"}>
          <b style={{ fontSize: 16 }}>{pend!.length} {pend!.length === 1 ? "post aguardando" : "posts aguardando"} sua aprovação</b>
          <span>Toque para ver e aprovar</span>
        </a>
      )}
      {(pend || []).length > 1 && (
        <div className="card">
          {pend!.map((t: any) => (
            <a key={t.token_aprovacao} href={"/app/aprovacoes"} className="row between">
              <span>{t.titulo}{parceira && t.marca ? ` · ${t.marca.nome}` : ""}</span><span className="tag warn">Aprovar</span>
            </a>
          ))}
        </div>
      )}

      {aceitePendente(contrato) && <a href="/app/contrato#combinados" className="banner-aviso"><ScrollText size={18} /><span><b>Leia e aceite os combinados do contrato</b><br />Leva um minuto e deixa tudo claro para os dois lados.</span></a>}
      <CronogramaMes cliente={c} mes={mesCron} />
      {mesAnterior >= "2027-01" && <Retrospectiva cliente={c} mes={mesAnterior} compacta />}
      {mesAnterior >= "2027-01" && (!aval ? <AvaliarMes mes={mesAnterior} nomeMes={nomeAnt} /> : (
        <section className="card nps-obrigado"><b className="nota">{aval.nota}</b><span><b>Obrigada pela avaliação de {nomeAnt}!</b><br /><span className="muted">Sua nota ajuda a gente a melhorar todo mês.</span></span></section>
      ))}

      {plano.length > 0 && (
        <section className="card" style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
          <div className="anel" role="img" aria-label={`${feitas} de ${plano.length} conteúdos entregues`}>
            <svg width="112" height="112" viewBox="0 0 112 112">
              <circle cx="56" cy="56" r="48" fill="none" stroke="#1b0833" strokeWidth="12" />
              <circle cx="56" cy="56" r="48" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 301.6} 301.6`} />
            </svg>
            <div><span><b>{feitas}</b><span className="muted">de {plano.length}</span></span></div>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <h2>{nomeMes(mes).split(" ")[0].replace(/^./, (l) => l.toUpperCase())} até agora</h2>
            {[...porFormato.entries()].map(([f, [a, b]]) => <span key={f} className="muted">{f}: {a} de {b}</span>)}
          </div>
        </section>
      )}

      <a href="/app/contrato" className="item"><span className="row" style={{ gap: 10 }}><FileText size={20} /><span><b>Contrato</b><br /><span className="muted">{aceitePendente(contrato) ? "Combinados esperando seu aceite" : "Documento, entregáveis e combinados"}</span></span></span><span className={`tag ${aceitePendente(contrato) ? "warn" : "brand"}`}>Abrir</span></a>
      <a href="/app/agenda" className="item"><span><b>Agenda</b><br /><span className="muted">Gravações, reuniões e marcar horário</span></span><span className="tag brand">Abrir</span></a>
      {comp?.[0] && (
        <section className="card row" style={{ flexDirection: "row" }}>
          <div className="datebox"><span>{dataBR(comp[0].inicio, { weekday: "short" }).replace(".", "").toUpperCase()}</span><b>{dataBR(comp[0].inicio, { day: "2-digit" })}</b></div>
          <div><span className="muted">Próximo compromisso</span><br /><b>{comp[0].titulo} · {horaBR(comp[0].inicio)}</b>{comp[0].local && <><br /><span className="muted">{comp[0].local}</span></>}</div>
        </section>
      )}

      <AtivarNotificacoes />
      <a href="/sair" className="muted" style={{ textAlign: "center" }}>Sair</a>
    </>
  );
}
