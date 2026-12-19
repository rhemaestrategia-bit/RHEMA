import { db } from "@/lib/db";
import { logoRhema } from "@/lib/marca";
import Avatar from "@/components/Avatar";
import { requireCliente } from "@/lib/session";
import { dataBR, horaBR, limitesMes, mesAtual, nomeMes, statusCliente, FINALIZADAS } from "@/lib/format";
import AtivarNotificacoes from "@/components/Notificacoes";
import Avisos from "@/components/Avisos";

export default async function Inicio() {
  const c = await requireCliente();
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
  const logoR = await logoRhema().catch(() => null);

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
            <h2>Entregas de {nomeMes(mes).split(" ")[0]}</h2>
            {[...porFormato.entries()].map(([f, [a, b]]) => <span key={f} className="muted">{f}: {a} de {b}</span>)}
          </div>
        </section>
      )}

      <a href="/app/agenda" className="item"><span><b>Agenda</b><br /><span className="muted">Seus compromissos e marcar horário</span></span><span className="tag brand">Abrir</span></a>
      {comp?.[0] && (
        <section className="card row" style={{ flexDirection: "row" }}>
          <div className="datebox"><span>{dataBR(comp[0].inicio, { weekday: "short" }).replace(".", "").toUpperCase()}</span><b>{dataBR(comp[0].inicio, { day: "2-digit" })}</b></div>
          <div><span className="muted">Próximo compromisso</span><br /><b>{comp[0].titulo} · {horaBR(comp[0].inicio)}</b>{comp[0].local && <><br /><span className="muted">{comp[0].local}</span></>}</div>
        </section>
      )}

      {proximos.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <h2>Próximos conteúdos</h2>
          {proximos.map((t: any, i) => {
            const st = statusCliente(t.etapa);
            return (
              <div key={i} className="item">
                <span><b>{dataBR(t.data_publicacao, { weekday: "short", day: "2-digit" })} · {t.formato || t.titulo}</b><br /><span className="muted">{parceira && t.marca ? `${t.marca.nome} · ` : ""}{t.redes}</span></span>
                <span className={`tag ${st.cls}`}>{st.txt}</span>
              </div>
            );
          })}
        </section>
      )}

      <AtivarNotificacoes />
      <Avisos clienteId={c.id} limite={5} />
      <a href="/sair" className="muted" style={{ textAlign: "center" }}>Sair</a>
    </>
  );
}
