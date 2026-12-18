import { db } from "@/lib/db";
import { brl, dataBR, hojeISO, limitesMes, mesAtual, nomeMes, waLink } from "@/lib/format";
import { gerarCobrancasMes, cobrarFechamento, statusCobranca } from "../actions";

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const hoje = hojeISO();
  const d = db();
  const [{ data: cobr }, { data: parceiras }, { data: aprovadas }, { data: gravs }, { data: editores }, { data: valores }] = await Promise.all([
    d.from("cobrancas").select("*,cliente:clientes(nome,whatsapp)").gte("competencia", ini).lt("competencia", prox).order("vencimento"),
    d.from("clientes").select("id,nome,dia_vencimento").eq("tipo", "parceira").neq("status", "encerrado"),
    d.from("tarefas").select("id,titulo,formato,editor_id,cliente_id,preco_cliente,aprovado_em,marca:marcas(nome),servico:servicos(nome,preco)").gte("aprovado_em", ini).lt("aprovado_em", prox),
    d.from("compromissos").select("id,titulo,cliente_id,preco_cliente,inicio,marca:marcas(nome)").eq("realizado", true).gte("inicio", ini).lt("inicio", prox),
    d.from("perfis").select("*").eq("ativo", true).order("nome"),
    d.from("valores_editor").select("*"),
  ]);

  const recebido = (cobr || []).filter((c) => c.status === "pago").reduce((a, c) => a + Number(c.valor), 0);
  const aberto = (cobr || []).filter((c) => c.status === "aberto").reduce((a, c) => a + Number(c.valor), 0);

  // Pagamento da equipe: peça conta quando foi aprovada no mês
  const pagamentos = (editores || []).map((e) => {
    const pecas = (aprovadas || []).filter((t) => t.editor_id === e.id);
    const valorPeca = (f: string | null) => Number((valores || []).find((v) => v.editor_id === e.id && v.formato?.toLowerCase() === (f || "").toLowerCase())?.valor || 0);
    const total = e.tipo_pagamento === "fixo" ? Number(e.valor_fixo) : pecas.reduce((a, t) => a + valorPeca(t.formato), 0);
    return { e, pecas, total };
  }).filter((x) => x.pecas.length || x.e.tipo_pagamento === "fixo" && Number(x.e.valor_fixo) > 0);
  const custoEquipe = pagamentos.reduce((a, x) => a + x.total, 0);

  return (
    <>
      <div className="row between">
        <h1>Financeiro · {nomeMes(mes)}</h1>
        <form className="row"><input type="month" name="mes" defaultValue={mes} style={{ width: 170 }} /><button className="btn sec">Ver mês</button></form>
      </div>

      <nav className="subtabs">
        <a href="/painel/financeiro" className="on">Cobranças e resultado</a>
        <a href="/painel/financeiro/equipe" className="">Equipe e pagamentos</a>
      </nav>
      <div className="grid">
        <div className="card"><span className="muted">Recebido</span><span className="big">{brl(recebido)}</span></div>
        <div className="card"><span className="muted">A receber</span><span className="big">{brl(aberto)}</span></div>
        <div className="card"><span className="muted">Custo da equipe</span><span className="big">{brl(custoEquipe)}</span></div>
        <div className="card"><span className="muted">Fica para a Rhema (previsto)</span><span className="big">{brl(recebido + aberto - custoEquipe)}</span></div>
      </div>

      <section className="card">
        <div className="row between">
          <h2>Mensalidades e cobranças</h2>
          <form action={gerarCobrancasMes}><input type="hidden" name="mes" value={mes} /><button className="btn">Gerar mensalidades do mês</button></form>
        </div>
        <div className="tablebox">
          <table>
            <thead><tr><th>Cliente</th><th>Descrição</th><th>Valor</th><th>Vencimento</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {(cobr || []).map((c: any) => {
                const vencido = c.status === "aberto" && c.vencimento && c.vencimento < hoje;
                return (
                  <tr key={c.id}>
                    <td><b>{c.cliente?.nome}</b></td><td>{c.descricao}</td><td>{brl(c.valor)}</td><td>{dataBR(c.vencimento)}</td>
                    <td><span className={`tag ${c.status === "pago" ? "ok" : vencido ? "erro" : "warn"}`}>{c.status === "pago" ? `Pago ${dataBR(c.pago_em)}` : vencido ? "Vencido" : "Em aberto"}</span></td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <form action={statusCobranca}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={c.status === "pago" ? "aberto" : "pago"} /><button className="btn sec sm">{c.status === "pago" ? "Desfazer" : "Dar baixa"}</button></form>
                        {c.status === "aberto" && <a className="btn zap sm" target="_blank" href={waLink(c.cliente?.whatsapp, `Oi! Passando para lembrar da mensalidade de ${nomeMes(mes)} (${brl(c.valor)}), com vencimento em ${dataBR(c.vencimento)}. O Pix está no seu app Rhema 💜`)}>Lembrar</a>}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!cobr?.length && <tr><td colSpan={6} className="muted">Nenhuma cobrança neste mês. Clique em "Gerar mensalidades do mês".</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {(parceiras || []).map((p) => {
        const itens = [
          ...(aprovadas || []).filter((t) => t.cliente_id === p.id).map((t: any) => ({ id: t.id, data: t.aprovado_em, desc: `${t.servico?.nome || t.formato || "Peça"} · ${t.titulo}`, escola: t.marca?.nome, valor: Number(t.preco_cliente ?? t.servico?.preco ?? 0) })),
          ...(gravs || []).filter((g) => g.cliente_id === p.id).map((g: any) => ({ id: g.id, data: g.inicio, desc: `Gravação · ${g.titulo}`, escola: g.marca?.nome, valor: Number(g.preco_cliente || 0) })),
        ].sort((a, b) => a.data.localeCompare(b.data));
        const total = itens.reduce((a, i) => a + i.valor, 0);
        const escolas = [...new Set(itens.map((i) => i.escola || "Sem escola"))];
        return (
          <section key={p.id} className="card">
            <div className="row between">
              <h2>Fechamento por demanda · {p.nome}</h2>
              <form action={cobrarFechamento} className="row">
                <input type="hidden" name="cliente_id" value={p.id} /><input type="hidden" name="mes" value={mes} /><input type="hidden" name="valor" value={total} />
                <input type="hidden" name="vencimento" value={`${prox.slice(0, 7)}-${String(p.dia_vencimento || 10).padStart(2, "0")}`} />
                <button className="btn">Gerar cobrança de {brl(total)}</button>
              </form>
            </div>
            {escolas.map((es) => {
              const li = itens.filter((i) => (i.escola || "Sem escola") === es);
              return (
                <div key={es} className="stack" style={{ gap: 4 }}>
                  <h3>{es} · {brl(li.reduce((a, i) => a + i.valor, 0))}</h3>
                  {li.map((i) => <div key={i.id} className="row between muted"><span>{dataBR(i.data, { day: "2-digit", month: "2-digit" })} · {i.desc}</span><span>{brl(i.valor)}</span></div>)}
                </div>
              );
            })}
            {!itens.length && <p className="muted">Nada aprovado ou gravado neste mês ainda.</p>}
          </section>
        );
      })}

      <section className="card">
        <h2>Pagamento da equipe</h2>
        <p className="muted">Peça conta quando é aprovada. Valores por formato em <a href="/painel/financeiro/equipe">Equipe</a>.</p>
        {pagamentos.map(({ e, pecas, total }) => (
          <details key={e.id}>
            <summary className="row between" style={{ cursor: "pointer" }}>
              <span><b>{e.nome || e.email}</b> · {e.tipo_pagamento === "fixo" ? "fixo mensal" : `${pecas.length} peça(s) aprovada(s)`}</span>
              <b>{brl(total)}</b>
            </summary>
            {pecas.map((t: any) => <div key={t.id} className="muted">{dataBR(t.aprovado_em, { day: "2-digit", month: "2-digit" })} · {t.formato || "—"} · {t.titulo}{t.marca ? ` (${t.marca.nome})` : ""}</div>)}
          </details>
        ))}
        {!pagamentos.length && <p className="muted">Nenhuma peça aprovada neste mês.</p>}
      </section>
    </>
  );
}
