import { db } from "@/lib/db";
import { dataBR, limitesMes, nomeMes, FINALIZADAS } from "@/lib/format";
import { numeracaoDoMes } from "@/lib/numeracao";
import { CalendarDays } from "lucide-react";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** Cronograma do cliente: dias fixos da semana + o que está previsto no mês (agrupado por escola quando há várias). */
export default async function CronogramaMes({ cliente, mes, base = "/app" }: { cliente: any; mes: string; base?: string }) {
  const d = db();
  const { ini, prox } = limitesMes(mes);
  const [y, m] = mes.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const [{ data: grade }, { data: doMes }] = await Promise.all([
    d.from("grade_semanal").select("dia_semana,formato,redes,marca:marcas(nome)").eq("cliente_id", cliente.id).order("dia_semana"),
    d.from("tarefas").select("id,titulo,formato,etapa,data_publicacao,cliente_id,criado_em,marca:marcas(nome)").eq("cliente_id", cliente.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
  ]);
  const numeros = await numeracaoDoMes((doMes || []) as any[]);
  const porDia = new Map<number, any[]>();
  (grade || []).forEach((g: any) => porDia.set(g.dia_semana, [...(porDia.get(g.dia_semana) || []), g]));
  const ordemDias = [1, 2, 3, 4, 5, 6, 0].filter((x) => porDia.has(x));
  const situ = (e: string) => FINALIZADAS.includes(e) ? ["pronto", "Pronto"] : e === "aprovacao" ? ["aprovar", "Para você aprovar"] : ["fazer", "Em produção"];
  const ord = [...(doMes || [])].sort((p: any, q: any) => p.data_publicacao.localeCompare(q.data_publicacao) || Number((numeros.get(p.id) || "0/").split("/")[0]) - Number((numeros.get(q.id) || "0/").split("/")[0]));
  const Linha = ({ t }: { t: any }) => { const [k, rot] = situ(t.etapa); return (
    <div className="ag-item">
      <b style={{ width: 48 }}>{dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })}</b>
      <span className="ag-tit">{t.formato || t.titulo}</span>
      {numeros.get(t.id) && <span className="num-mes">{numeros.get(t.id)}</span>}
      <span className={`pt-st ${k}`}>{rot}</span>
    </div>
  ); };
  const grupos = new Map<string, any[]>();
  ord.forEach((t: any) => { const g = t.marca?.nome || ""; grupos.set(g, [...(grupos.get(g) || []), t]); });

  return (
    <section className="card" id="cronograma">
      <h2 className="row" style={{ gap: 8 }}><CalendarDays size={18} />Cronograma</h2>
      {ordemDias.length > 0 && (
        <div className="ct-grade">
          {ordemDias.map((dia) => (
            <div key={dia}><b>{DIAS[dia]}</b>{porDia.get(dia)!.map((g: any, i: number) => <span key={i}>{g.formato}{g.marca?.nome ? ` · ${g.marca.nome}` : ""}{g.redes ? ` · ${g.redes}` : ""}</span>)}</div>
          ))}
        </div>
      )}
      <div className="row between" style={{ marginTop: 4 }}>
        <a className="icone-btn" href={`${base}?cron=${mesDe(-1)}#cronograma`} aria-label="Mês anterior">‹</a>
        <b>{nomeMes(mes)}</b>
        <a className="icone-btn" href={`${base}?cron=${mesDe(1)}#cronograma`} aria-label="Próximo mês">›</a>
      </div>
      {!ord.length ? <p className="muted">Nenhum conteúdo previsto para {nomeMes(mes).split(" ")[0]}.</p>
        : grupos.size <= 1 ? <div className="stack" style={{ gap: 2 }}>{ord.map((t: any) => <Linha key={t.id} t={t} />)}</div>
        : (
          <div className="stack" style={{ gap: 6 }}>
            {[...grupos.entries()].sort((x, y2) => x[0].localeCompare(y2[0])).map(([g, lista]) => (
              <details key={g} className="ct-grupo">
                <summary><b>{g || cliente.nome}</b><span className="apagado">{lista.filter((t) => FINALIZADAS.includes(t.etapa)).length}/{lista.length} prontos</span></summary>
                <div className="stack" style={{ gap: 2, marginTop: 6 }}>{lista.map((t) => <Linha key={t.id} t={t} />)}</div>
              </details>
            ))}
          </div>
        )}
    </section>
  );
}
