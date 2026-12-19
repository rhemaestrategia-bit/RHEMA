import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { brl, dataBR, limitesMes, mesAtual, nomeMes, FINALIZADAS } from "@/lib/format";
import { contratoDoCliente, aceitePendente } from "@/lib/contrato";
import { numeracaoDoMes } from "@/lib/numeracao";
import { aceitarCombinados } from "../actions";
import { FileText, CalendarDays, Package, ScrollText, Wallet, ExternalLink, CheckCircle2 } from "lucide-react";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default async function ContratoCliente({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const c = await requireCliente();
  const sp = await searchParams;
  const d = db();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : mesAtual();
  const { ini, prox } = limitesMes(mes);
  const [y, m] = mes.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const [ct, { data: grade }, { data: doMes }] = await Promise.all([
    contratoDoCliente(c.id),
    d.from("grade_semanal").select("dia_semana,formato,redes,marca:marcas(nome)").eq("cliente_id", c.id).order("dia_semana"),
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente_id,criado_em,marca:marcas(nome)").eq("cliente_id", c.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
  ]);
  const numeros = await numeracaoDoMes((doMes || []) as any[]);
  const pend = aceitePendente(ct);
  const parceira = c.tipo === "parceira";
  // grade agrupada por dia
  const porDia = new Map<number, any[]>();
  (grade || []).forEach((g: any) => porDia.set(g.dia_semana, [...(porDia.get(g.dia_semana) || []), g]));
  const ordemDias = [1, 2, 3, 4, 5, 6, 0].filter((x) => porDia.has(x));
  const situ = (e: string) => FINALIZADAS.includes(e) ? ["pronto", "Pronto"] : e === "aprovacao" ? ["aprovar", "Para você aprovar"] : ["fazer", "Em produção"];

  return (
    <>
      <h1>Contrato</h1>

      {!ct ? <div className="vazio-box">O seu contrato aparece aqui assim que a Rhema cadastrar.</div> : (
        <>
          {pend && <a href="#combinados" className="banner-aviso"><ScrollText size={18} /><span><b>Leia e aceite os combinados</b><br />Leva um minuto e deixa tudo claro para os dois lados.</span></a>}

          <section className="card ct-resumo">
            <div className="row between" style={{ alignItems: "flex-start" }}>
              <span className="stack" style={{ gap: 2 }}><span className="apagado row" style={{ gap: 6, fontSize: 13 }}><FileText size={14} />Seu contrato</span><h2 style={{ margin: 0 }}>{ct.titulo}</h2></span>
              {!pend && ct.aceito_em && <span className="tag ok"><CheckCircle2 size={12} /> aceito</span>}
            </div>
            <div className="ct-dados">
              <div><span>Vigência</span><b>{ct.inicio ? dataBR(ct.inicio) : "—"} a {ct.fim ? dataBR(ct.fim) : "sem término"}</b></div>
              {Number(ct.valor) > 0 && <div><span>Valor</span><b>{brl(ct.valor)}</b></div>}
              {ct.forma_pagamento && <div><span>Pagamento</span><b>{ct.forma_pagamento}</b></div>}
            </div>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {ct.drive_url && <a className="btn" href={ct.drive_url} target="_blank" rel="noopener"><ExternalLink size={15} /> Abrir contrato</a>}
              {!parceira && <a className="btn sec" href="/app/financeiro"><Wallet size={15} /> Faturas e pagamentos</a>}
            </div>
          </section>

          {ct.entregaveis.length > 0 && (
            <section className="card">
              <h2 className="row" style={{ gap: 8 }}><Package size={18} />Entregáveis do contrato</h2>
              {ct.entregaveis.map((e: any) => (
                <div key={e.id} className="stack" style={{ gap: 5 }}>
                  <div className="row between"><span>{e.formato}</span><b>{e.feitos} de {e.quantidade}</b></div>
                  <div className="barra"><i style={{ width: `${e.pct}%` }} /></div>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <section className="card">
        <h2 className="row" style={{ gap: 8 }}><CalendarDays size={18} />Cronograma</h2>
        {ordemDias.length > 0 && (
          <div className="ct-grade">
            {ordemDias.map((dia) => (
              <div key={dia}><b>{DIAS[dia]}</b>{porDia.get(dia)!.map((g: any, i: number) => <span key={i}>{g.formato}{g.marca?.nome ? ` · ${g.marca.nome}` : ""}{g.redes ? ` · ${g.redes}` : ""}</span>)}</div>
            ))}
          </div>
        )}
        <div className="row between" style={{ marginTop: 4 }}>
          <a className="icone-btn" href={`/app/contrato?mes=${mesDe(-1)}`} aria-label="Mês anterior">‹</a>
          <b>{nomeMes(mes)}</b>
          <a className="icone-btn" href={`/app/contrato?mes=${mesDe(1)}`} aria-label="Próximo mês">›</a>
        </div>
        {(() => {
          const ord = [...(doMes || [])].sort((p: any, q: any) => p.data_publicacao.localeCompare(q.data_publicacao) || Number((numeros.get(p.id) || "0/").split("/")[0]) - Number((numeros.get(q.id) || "0/").split("/")[0]));
          const Linha = ({ t }: { t: any }) => { const [k, rot] = situ(t.etapa); return (
            <div className="ag-item">
              <b style={{ width: 48 }}>{dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })}</b>
              <span className="ag-tit">{t.formato || t.titulo}</span>
              {numeros.get(t.id) && <span className="num-mes">{numeros.get(t.id)}</span>}
              <span className={`pt-st ${k}`}>{rot}</span>
            </div>
          ); };
          if (!ord.length) return <p className="muted">Nenhum conteúdo previsto para {nomeMes(mes).split(" ")[0]}.</p>;
          const grupos = new Map<string, any[]>();
          ord.forEach((t: any) => { const g = t.marca?.nome || ""; grupos.set(g, [...(grupos.get(g) || []), t]); });
          if (grupos.size <= 1) return <div className="stack" style={{ gap: 2 }}>{ord.map((t: any) => <Linha key={t.id} t={t} />)}</div>;
          return (
            <div className="stack" style={{ gap: 6 }}>
              {[...grupos.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([g, lista]) => {
                const prontos = lista.filter((t) => FINALIZADAS.includes(t.etapa)).length;
                return (
                  <details key={g} className="ct-grupo">
                    <summary><b>{g || c.nome}</b><span className="apagado">{prontos}/{lista.length} prontos</span></summary>
                    <div className="stack" style={{ gap: 2, marginTop: 6 }}>{lista.map((t) => <Linha key={t.id} t={t} />)}</div>
                  </details>
                );
              })}
            </div>
          );
        })()}
      </section>

      {ct?.combinados?.trim() && (
        <section className="card" id="combinados">
          <h2 className="row" style={{ gap: 8 }}><ScrollText size={18} />Combinados</h2>
          <p className="ct-texto">{ct.combinados}</p>
          {pend ? (
            <form action={aceitarCombinados} className="stack" style={{ gap: 10 }}>
              <input type="hidden" name="id" value={ct.id} />
              <label className="row" style={{ gap: 10, alignItems: "flex-start" }}><input type="checkbox" required style={{ width: 20, height: 20, marginTop: 2 }} /><span>Li os combinados e estou de acordo com eles.</span></label>
              <button className="btn">Li e estou de acordo</button>
            </form>
          ) : (
            <p className="ct-aceito"><CheckCircle2 size={16} /> {ct.aceito_por ? `${ct.aceito_por} confirmou` : "Você confirmou"} em {dataBR(ct.aceito_em)}. Obrigada!</p>
          )}
        </section>
      )}
    </>
  );
}
