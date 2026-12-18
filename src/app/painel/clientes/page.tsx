import { db } from "@/lib/db";
import { brl, limitesMes, mesAtual, FINALIZADAS } from "@/lib/format";
import { criarCliente } from "../actions";

const STATUS: Record<string, string> = { onboarding: "Onboarding", ativo: "Ativo", pausado: "Pausado", encerrado: "Encerrado" };

export default async function Clientes() {
  const d = db();
  const { ini, prox } = limitesMes(mesAtual());
  const [{ data: clientes }, { data: tarefas }, { data: cobr }] = await Promise.all([
    d.from("clientes").select("*").order("nome"),
    d.from("tarefas").select("cliente_id,etapa,extra").gte("data_publicacao", ini).lt("data_publicacao", prox),
    d.from("cobrancas").select("cliente_id,status").gte("competencia", ini).lt("competencia", prox),
  ]);
  const { data: pend } = await d.from("tarefas").select("cliente_id").eq("etapa", "aprovacao");

  return (
    <>
      <h1>Clientes e contratos</h1>
      <section className="card">
        <div className="tablebox">
          <table>
            <thead><tr><th>Cliente</th><th>Tipo</th><th>Status</th><th>Entregas do mês</th><th>Aprovações pendentes</th><th>Mensalidade</th><th>Financeiro do mês</th></tr></thead>
            <tbody>
              {(clientes || []).map((c) => {
                const ts = (tarefas || []).filter((t) => t.cliente_id === c.id && !t.extra);
                const feitas = ts.filter((t) => FINALIZADAS.includes(t.etapa)).length;
                const pendentes = (pend || []).filter((t) => t.cliente_id === c.id).length;
                const cb = (cobr || []).find((x) => x.cliente_id === c.id);
                return (
                  <tr key={c.id}>
                    <td><a href={`/painel/clientes/${c.id}`}><b>{c.nome}</b></a></td>
                    <td>{c.tipo === "parceira" ? "Parceira (por demanda)" : "Social media"}</td>
                    <td><span className={`tag ${c.status === "ativo" ? "ok" : c.status === "onboarding" ? "brand" : ""}`}>{STATUS[c.status]}</span></td>
                    <td>{ts.length ? `${feitas} de ${ts.length}` : "—"}</td>
                    <td>{pendentes || "—"}</td>
                    <td>{c.tipo === "parceira" ? "Por demanda" : brl(c.valor_mensal)}</td>
                    <td>{cb ? <span className={`tag ${cb.status === "pago" ? "ok" : "warn"}`}>{cb.status === "pago" ? "Pago" : "Em aberto"}</span> : "—"}</td>
                  </tr>
                );
              })}
              {!clientes?.length && <tr><td colSpan={7} className="muted">Nenhum cliente ainda. Cadastre o primeiro abaixo.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Novo cliente</h2>
        <form action={criarCliente} className="form">
          <label>Nome<input name="nome" required /></label>
          <label>Tipo
            <select name="tipo"><option value="social">Social media (mensal)</option><option value="parceira">Agência parceira (por demanda)</option></select>
          </label>
          <label>WhatsApp<input name="whatsapp" placeholder="11 99999-9999" /></label>
          <label>E-mail<input name="email" type="email" /></label>
          <label>Plano<input name="plano_nome" placeholder="Social media completo" /></label>
          <label>Valor mensal (R$)<input name="valor_mensal" inputMode="decimal" /></label>
          <label>Dia de vencimento<input name="dia_vencimento" type="number" min={1} max={28} defaultValue={10} /></label>
          <button className="btn">Cadastrar</button>
        </form>
      </section>
    </>
  );
}
