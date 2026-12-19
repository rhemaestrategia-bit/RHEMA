import { db } from "@/lib/db";
import { logoRhema } from "@/lib/marca";
import Avatar from "@/components/Avatar";
import { requireCliente } from "@/lib/session";
import { brl, dataBR, horaBR, hojeISO, limitesMes, mesAtual, nomeMes, corCliente, FINALIZADAS } from "@/lib/format";
import Retrospectiva from "@/components/Retrospectiva";
import AvaliarMes from "@/components/AvaliarMes";
import CalendarioCliente, { type ItemCal } from "@/components/CalendarioCliente";
import { contratoDoCliente, aceitePendente } from "@/lib/contrato";
import { numeracaoDoMes } from "@/lib/numeracao";
import { CheckCircle2, Wallet, ScrollText, CalendarPlus, ChevronRight, Sparkles, Video, Users } from "lucide-react";

const PRIMEIRO_MES = "2027-01";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ cron?: string }> }) {
  const c = await requireCliente();
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  const mes = mesAtual();
  const mesCron = /^\d{4}-\d{2}$/.test(sp.cron || "") ? sp.cron! : (mes < PRIMEIRO_MES ? PRIMEIRO_MES : mes);
  const { ini, prox } = limitesMes(mesCron);
  const [ya, ym] = mes.split("-").map(Number);
  const mesAnterior = new Date(Date.UTC(ya, ym - 2, 1)).toISOString().slice(0, 7);
  const [cy, cm] = mesCron.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(cy, cm - 1 + n, 1)).toISOString().slice(0, 7);
  const diaDoMes = Number(hoje.slice(8, 10));
  const em5 = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);

  const [{ count: nAprovar }, { data: doMes }, { data: comps }, { data: proxComp }, { data: abertas }, { data: aval }, contrato, logoR] = await Promise.all([
    d.from("tarefas").select("id", { count: "exact", head: true }).eq("cliente_id", c.id).eq("etapa", "aprovacao"),
    d.from("tarefas").select("id,titulo,etapa,data_publicacao,formato,cliente_id,criado_em,marca:marcas(nome)").eq("cliente_id", c.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
    d.from("compromissos").select("id,titulo,tipo,inicio").eq("cliente_id", c.id).gte("inicio", `${ini}T03:00:00Z`).lt("inicio", `${prox}T03:00:00Z`),
    d.from("compromissos").select("titulo,tipo,inicio,local").eq("cliente_id", c.id).gte("inicio", new Date().toISOString()).order("inicio").limit(1),
    d.from("cobrancas").select("valor,vencimento,competencia,descricao").eq("cliente_id", c.id).eq("status", "aberto").order("vencimento"),
    d.from("avaliacoes").select("nota").eq("cliente_id", c.id).eq("mes", mesAnterior).maybeSingle(),
    contratoDoCliente(c.id).catch(() => null),
    logoRhema().catch(() => null),
  ]);
  const { data: tiposAg } = await d.from("tipos_agendamento").select("nome,slug").eq("ativo", true).eq("para_leads", false).order("criado_em");
  const tipoDe = (re: RegExp) => (tiposAg || []).find((x) => re.test(`${x.nome} ${x.slug}`.toLowerCase()));
  const tGrav = tipoDe(/grava/), tReun = tipoDe(/reuni|call|conversa/);
  const linkAg = (t?: { slug: string }) => t ? `/agendar/${t.slug}?c=${c.id}` : "/app/agenda";
  const numeros = await numeracaoDoMes((doMes || []) as any[]);
  const diaSP = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
  const itens: ItemCal[] = [
    ...(doMes || []).map((t: any) => ({ id: t.id, dia: t.data_publicacao, tipo: "post" as const, titulo: t.titulo, formato: (t.formato || "").replace(" (anúncio)", ""), situacao: (FINALIZADAS.includes(t.etapa) ? "pronto" : t.etapa === "aprovacao" ? "aprovar" : "fazer") as any, numero: numeros.get(t.id), marca: t.marca?.nome })),
    ...(comps || []).map((x: any) => ({ id: x.id, dia: diaSP(x.inicio), tipo: "compromisso" as const, titulo: x.titulo, hora: horaBR(x.inicio), comp: x.tipo })),
  ];

  // O que precisa do cliente agora (só aparece quando existe)
  const conta = (abertas || []).find((x) => x.vencimento <= em5);
  const combinados = aceitePendente(contrato);
  const mostraFechamento = mesAnterior >= PRIMEIRO_MES && diaDoMes <= 10;
  const pedeNota = mesAnterior >= PRIMEIRO_MES && diaDoMes <= 15 && !aval;
  const pendencias = (nAprovar || 0) + (conta ? 1 : 0) + (combinados ? 1 : 0);
  const nomeAnt = nomeMes(mesAnterior).split(" ")[0];
  const primeiroNome = (c.contato_nome || c.nome).split(" ")[0];
  const hora = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  return (
    <>
      <div className="row between">
        <div className="brandmark row" style={{ fontSize: 22, gap: 10 }}>{logoR && <img src={logoR} alt="" style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover" }} />}Rhema</div>
        <span className="apagado" style={{ fontSize: 13 }}>{(() => { const t = dataBR(hoje, { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); })()}</span>
      </div>

      <div className="ini-ola">
        <Avatar c={c} size={52} />
        <div>
          <h1>{saudacao}, {primeiroNome}</h1>
          <p>{pendencias ? `${pendencias === 1 ? "Tem 1 coisa" : `Tem ${pendencias} coisas`} esperando você` : "Tudo em dia por aqui ✨"}</p>
        </div>
      </div>

      <div className="ini-cols">
        <div className="ini-lado">
      <div className="ini-marcar">
        <a href={linkAg(tGrav)}><Video size={20} /><b>Marcar gravação</b><small>Escolha dia e horário</small></a>
        <a href={linkAg(tReun)}><Users size={20} /><b>Marcar reunião</b><small>Online ou presencial</small></a>
      </div>
      {proxComp?.[0] && (
        <a href="/app/agenda" className="ini-agenda">
          <div className="datebox"><span>{dataBR(proxComp[0].inicio, { weekday: "short" }).replace(".", "").toUpperCase()}</span><b>{dataBR(proxComp[0].inicio, { day: "2-digit" })}</b></div>
          <span className="tx"><small>Próximo compromisso</small><b>{proxComp[0].titulo} · {horaBR(proxComp[0].inicio)}</b>{proxComp[0].local && <small>{proxComp[0].local}</small>}</span>
          <ChevronRight size={18} />
        </a>
      )}

      {pendencias > 0 && (
        <div className="ini-acoes">
          {(nAprovar || 0) > 0 && <a href="/app/aprovacoes" className="ini-acao amarelo"><CheckCircle2 size={20} /><span><b>{nAprovar} {nAprovar === 1 ? "post para aprovar" : "posts para aprovar"}</b><small>Aprovando hoje, a gente já deixa programado</small></span><ChevronRight size={18} /></a>}
          {conta && <a href="/app/financeiro" className={`ini-acao ${conta.vencimento < hoje ? "vermelho" : "lilas"}`}><Wallet size={20} /><span><b>{conta.vencimento < hoje ? "Pagamento vencido" : `Pagamento vence ${conta.vencimento === hoje ? "hoje" : dataBR(conta.vencimento, { day: "2-digit", month: "2-digit" })}`}</b><small>{brl(conta.valor)} · Pix com QR Code no app</small></span><ChevronRight size={18} /></a>}
          {combinados && <a href="/app/info#combinados" className="ini-acao lilas"><ScrollText size={20} /><span><b>Leia e aceite os combinados</b><small>Leva um minuto</small></span><ChevronRight size={18} /></a>}
        </div>
      )}

      {mostraFechamento && <Retrospectiva cliente={c} mes={mesAnterior} compacta />}
      {pedeNota && <AvaliarMes mes={mesAnterior} nomeMes={nomeAnt} />}

        </div>
        <div className="ini-cal">
      <CalendarioCliente mes={mesCron} nomeMes={nomeMes(mesCron)} itens={itens} hoje={hoje} cor={corCliente(c as any)} anterior={`/app?cron=${mesDe(-1)}#cronograma`} proximo={`/app?cron=${mesDe(1)}#cronograma`} />
        </div>
      </div>


      {!mostraFechamento && mesAnterior >= PRIMEIRO_MES && (
        <a href={`/app/resultados?mes=${mesAnterior}`} className="ini-agenda"><span className="ic"><Sparkles size={20} /></span><span className="tx"><b>Retrospectiva de {nomeAnt}</b><small>O que foi publicado e os resultados</small></span><ChevronRight size={18} /></a>
      )}
    </>
  );
}
