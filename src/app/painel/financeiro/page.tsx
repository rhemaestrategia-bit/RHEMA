import { db } from "@/lib/db";
import { nomeTipo, tipoEdicao, valorEdicao } from "@/lib/editor";
import { CampoMes, CampoData } from "@/components/Campos";
import { brl, dataBR, hojeISO, limitesMes, mesAtual, nomeMes, waLink } from "@/lib/format";
import { gerarCobrancasMes, cobrarFechamento, statusCobranca, salvarNF, pagarEditor } from "../actions";
import CopyButton from "@/components/CopyButton";
import { salvarDespesa, repetirFixas, pagarDespesa, movimentarCaixinha, apagarGestao } from "../actions-gestao";
import Confirm from "@/components/Confirm";
import Janela from "@/components/Janela";
import { FileText, Plus, ArrowDownLeft, ArrowUpRight, Clock, PiggyBank } from "lucide-react";

const CORES_CAT = ["#ff9f6b", "#5ecbff", "#ffc857", "#ff7eb6", "#e879f9", "#60a5fa", "#facc15", "#f87171", "#2dd4bf"];
const CATEGORIAS = ["Parceiros/Freelancers", "Equipamentos", "Ferramentas", "Taxa do cartão", "Comissão de venda", "Combustível e/ou Comida", "Impostos", "Pró-labore", "Outros"];

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string; aba?: string }> }) {
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const hoje = hojeISO();
  const d = db();
  const { data: editadasMes } = await d.from("tarefas").select("id,titulo,formato,tipo_edicao,editor_id,cliente_id,editado_em,valor_editor,editor_pago_em,cliente:clientes(nome),marca:marcas(nome)").not("editor_id", "is", null).gte("editado_em", ini).lt("editado_em", prox).order("editado_em");
  const [{ data: cobr }, { data: parceiras }, { data: aprovadas }, { data: gravs }, { data: editores }, { data: valores }] = await Promise.all([
    d.from("cobrancas").select("*,cliente:clientes(nome,whatsapp,documento,razao_social,email)").gte("competencia", ini).lt("competencia", prox).order("vencimento"),
    d.from("clientes").select("id,nome,dia_vencimento").eq("tipo", "parceira").neq("status", "encerrado"),
    d.from("tarefas").select("id,titulo,formato,editor_id,cliente_id,preco_cliente,aprovado_em,marca:marcas(nome),servico:servicos(nome,preco)").gte("aprovado_em", ini).lt("aprovado_em", prox),
    d.from("compromissos").select("id,titulo,cliente_id,preco_cliente,inicio,marca:marcas(nome)").eq("realizado", true).gte("inicio", ini).lt("inicio", prox),
    d.from("perfis").select("*").eq("ativo", true).order("nome"),
    d.from("valores_editor").select("*"),
  ]);
  const ano = mes.slice(0, 4);
  const [{ data: despesas }, { data: caixinhas }, { data: movs }, { data: cobrAno }, { data: conf }] = await Promise.all([
    d.from("despesas").select("*").gte("data", ini).lt("data", prox).order("data"),
    d.from("caixinhas").select("*").order("criado_em"),
    d.from("caixinha_movimentos").select("*").order("data", { ascending: false }),
    d.from("cobrancas").select("competencia,valor,status").gte("competencia", `${ano}-01-01`).lte("competencia", `${ano}-12-31`),
    d.from("config").select("meta_anual,cnpj,codigo_servico,descricao_servico,nome_agencia").eq("id", 1).single(),
  ]);
  const saidas = (despesas || []).reduce((a, x) => a + Number(x.valor), 0);
  const saidasPagas = (despesas || []).filter((x) => x.pago).reduce((a, x) => a + Number(x.valor), 0);
  const porMes = Array.from({ length: 12 }, (_, i) => {
    const m = `${ano}-${String(i + 1).padStart(2, "0")}`;
    const linhas = (cobrAno || []).filter((c) => c.competencia.startsWith(m));
    return { m, pago: linhas.filter((c) => c.status === "pago").reduce((a, c) => a + Number(c.valor), 0), previsto: linhas.reduce((a, c) => a + Number(c.valor), 0) };
  });
  const recebidoAno = porMes.reduce((a, x) => a + x.pago, 0);
  const mesesComValor = porMes.filter((x) => x.pago > 0).length || 1;
  const maxMes = Math.max(1, ...porMes.map((x) => x.previsto));
  const metaAnual = Number(conf?.meta_anual || 0);

  const recebido = (cobr || []).filter((c) => c.status === "pago").reduce((a, c) => a + Number(c.valor), 0);
  const aberto = (cobr || []).filter((c) => c.status === "aberto").reduce((a, c) => a + Number(c.valor), 0);

  // Pagamento da equipe: a peça conta no mês em que o editor entregou (marcou como editado)
  const pagamentos = (editores || []).map((e) => {
    const pecas = (editadasMes || []).filter((t: any) => t.editor_id === e.id).map((t: any) => ({ ...t, valor: t.valor_editor != null ? Number(t.valor_editor) : valorEdicao(t, e.id, valores || []) }));
    const total = e.tipo_pagamento === "fixo" ? Number(e.valor_fixo) : pecas.reduce((a: number, t: any) => a + t.valor, 0);
    const pago = pecas.filter((t: any) => t.editor_pago_em).reduce((a: number, t: any) => a + t.valor, 0);
    return { e, pecas, total, pago, falta: e.tipo_pagamento === "fixo" ? total : total - pago };
  }).filter((x) => x.pecas.length || x.e.tipo_pagamento === "fixo" && Number(x.e.valor_fixo) > 0);
  // o que já foi pago virou despesa; aqui entra só o que falta pagar
  const custoEquipe = pagamentos.reduce((a, x) => a + x.falta, 0);

  const aba = sp.aba || "resumo";
  const fica = recebido + aberto - custoEquipe - saidas;
  const porCat = CATEGORIAS.map((c, i) => ({ c, v: (despesas || []).filter((x) => x.categoria === c).reduce((a, x) => a + Number(x.valor), 0), cor: CORES_CAT[i % CORES_CAT.length] })).filter((x) => x.v);
  const entradas = recebido + aberto;
  const fatias = [{ c: "Equipe", v: custoEquipe, cor: "#a78bfa" }, ...porCat, { c: "Fica para a Rhema", v: Math.max(0, fica), cor: "#7ee2b8" }].filter((x) => x.v);
  const totFatias = fatias.reduce((a, x) => a + x.v, 0) || 1;
  const abas: [string, string][] = [["resumo", "Resumo"], ["cobrancas", "Cobranças"], ["saidas", "Saídas e caixinhas"], ["equipe", "Pagamento da equipe"]];
  return (
    <>
      <div className="titulo">
        <div><p className="data">{nomeMes(mes)}</p><h1>Financeiro</h1></div>
        <form className="row"><input type="hidden" name="aba" value={aba} /><CampoMes name="mes" valor={mes} rotulo="Período" /><button className="btn sec">Atualizar</button></form>
      </div>
      <nav className="subtabs">{abas.map(([k, n]) => <a key={k} href={`/painel/financeiro?aba=${k}&mes=${mes}`} className={aba === k ? "on" : ""}>{n}</a>)}</nav>

      {aba === "resumo" && (
        <>
          <div className="kpis">
            <a href={`/painel/financeiro?aba=cobrancas&mes=${mes}`} className="kpi menta"><span className="rot"><ArrowDownLeft />Recebido</span><span className="big">{brl(recebido)}</span><span className="sub">{(cobr || []).filter((c) => c.status === "pago").length} pagamentos</span></a>
            <a href={`/painel/financeiro?aba=cobrancas&mes=${mes}`} className="kpi ambar"><span className="rot"><Clock />A receber</span><span className="big">{brl(aberto)}</span><span className="sub">{(cobr || []).filter((c) => c.status === "aberto").length} em aberto</span></a>
            <a href={`/painel/financeiro?aba=saidas&mes=${mes}`} className="kpi rosa"><span className="rot"><ArrowUpRight />Saídas</span><span className="big">{brl(custoEquipe + saidas)}</span><span className="sub">equipe {brl(custoEquipe)} · despesas {brl(saidas)}</span></a>
            <div className="kpi"><span className="rot"><PiggyBank />Fica para a Rhema</span><span className="big">{brl(fica)}</span><span className="sub">{entradas ? `${Math.round((fica / entradas) * 100)}% do que entra` : "previsto"}</span></div>
          </div>
          <div className="duas">
            <section className="card">
        <div className="row between">
          <h2>Faturamento de {ano}</h2>
          <span className="muted">Recebido {brl(recebidoAno)} · média {brl(recebidoAno / mesesComValor)}/mês{metaAnual ? ` · meta ${brl(metaAnual)} (${Math.round((recebidoAno / metaAnual) * 100)}%)` : ""}</span>
        </div>
        <div className="row" style={{ alignItems: "flex-end", gap: 6, height: 140 }}>
          {porMes.map((x) => (
            <a key={x.m} href={`/painel/financeiro?mes=${x.m}`} title={`${nomeMes(x.m)}: recebido ${brl(x.pago)} de ${brl(x.previsto)}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, textDecoration: "none" }}>
              <div style={{ width: "100%", height: 110, display: "flex", alignItems: "flex-end", background: "rgba(255,255,255,.06)", borderRadius: 6, overflow: "hidden" }}>
                <div style={{ width: "100%", height: `${(x.pago / maxMes) * 100}%`, background: x.m === mes ? "#fff" : "#8b5cf6" }} />
              </div>
              <span className="muted" style={{ fontSize: 11 }}>{nomeMes(x.m).slice(0, 3)}</span>
            </a>
          ))}
        </div>
        {!metaAnual && <p className="muted">Defina a meta anual em <a href="/painel/config">Configurações</a>.</p>}
            </section>
            <section className="card">
              <div className="card-cab"><h2>Para onde vai o dinheiro</h2><span className="apagado">{brl(entradas)} entrando</span></div>
              {fatias.length ? (
                <>
                  <div className="empilhada">{fatias.map((f) => <i key={f.c} style={{ width: `${(f.v / totFatias) * 100}%`, background: f.cor }} title={`${f.c}: ${brl(f.v)}`} />)}</div>
                  <div className="stack" style={{ gap: 0 }}>
                    {fatias.map((f) => <div key={f.c} className="linha-item"><span className="row" style={{ gap: 8 }}><span className="dot" style={{ background: f.cor }} />{f.c}</span><span><b>{brl(f.v)}</b> <span className="apagado">{Math.round((f.v / totFatias) * 100)}%</span></span></div>)}
                  </div>
                </>
              ) : <div className="vazio-box">Sem movimento neste mês.</div>}
            </section>
          </div>
        </>
      )}

      {aba === "cobrancas" && (
        <>
      <section className="card">
        <div className="row between">
          <h2>Mensalidades e cobranças</h2>
          <form action={gerarCobrancasMes}><input type="hidden" name="mes" value={mes} /><button className="btn">Gerar mensalidades do mês</button></form>
        </div>
        <div className="tablebox">
          <table>
            <thead><tr><th>Cliente</th><th>Descrição</th><th>Valor</th><th>Vencimento</th><th>Situação</th><th>NF</th><th></th></tr></thead>
            <tbody>
              {(cobr || []).map((c: any) => {
                const vencido = c.status === "aberto" && c.vencimento && c.vencimento < hoje;
                return (
                  <tr key={c.id}>
                    <td><b>{c.cliente?.nome}</b></td><td>{c.descricao}</td><td>{brl(c.valor)}</td><td>{dataBR(c.vencimento)}</td>
                    <td><span className={`tag ${c.status === "pago" ? "ok" : vencido ? "erro" : "warn"}`}>{c.status === "pago" ? `Pago ${dataBR(c.pago_em)}` : vencido ? "Vencido" : "Em aberto"}</span></td>
                    <td>
                      {c.nf_numero || c.nf_url ? (
                        <a className="tag ok" href={c.nf_url || undefined} target="_blank">NF {c.nf_numero || "emitida"}</a>
                      ) : (
                        <Janela titulo={`Nota fiscal · ${c.cliente?.nome}`} className="icone-btn sm" botao={<FileText aria-label="Emitir nota fiscal" />}>
                          {(() => {
                            const txt = [
                              `PRESTADOR: ${conf?.nome_agencia || "Rhema"}${conf?.cnpj ? ` · CNPJ ${conf.cnpj}` : ""}`,
                              `TOMADOR: ${c.cliente?.razao_social || c.cliente?.nome}${c.cliente?.documento ? ` · ${c.cliente.documento}` : " · (falta CNPJ/CPF do cliente)"}${c.cliente?.email ? ` · ${c.cliente.email}` : ""}`,
                              `SERVIÇO: ${conf?.codigo_servico ? `${conf.codigo_servico} · ` : ""}${conf?.descricao_servico || "Gestão de redes sociais e produção de conteúdo"}`,
                              `DESCRIÇÃO: ${c.descricao || "Serviços"} · competência ${nomeMes(c.competencia.slice(0, 7))}`,
                              `VALOR: ${brl(c.valor)}`,
                            ].join("\n");
                            return (
                              <div className="stack">
                                <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0, background: "rgba(0,0,0,.25)", padding: 14, borderRadius: 12 }}>{txt}</pre>
                                {(!c.cliente?.documento || !conf?.cnpj) && <p className="erro">{!c.cliente?.documento ? "Falta o CNPJ/CPF do cliente (ficha do cliente → Contratos e dados). " : ""}{!conf?.cnpj ? "Falta o CNPJ da Rhema (Configurações)." : ""}</p>}
                                <div className="row">
                                  <CopyButton text={txt} label="Copiar dados" />
                                  <a className="btn" href="https://www.nfse.gov.br/EmissorNacional" target="_blank">Abrir emissor do governo</a>
                                </div>
                                <form action={salvarNF} className="form">
                                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="volta" value={`/painel/financeiro?aba=cobrancas&mes=${mes}`} />
                                  <label>Número da NF emitida<input name="nf_numero" /></label>
                                  <label>Link ou PDF da NF<input name="nf_url" placeholder="https://..." /></label>
                                  <button className="btn sec">Marcar como emitida</button>
                                </form>
                              </div>
                            );
                          })()}
                        </Janela>
                      )}
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <form action={statusCobranca}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={c.status === "pago" ? "aberto" : "pago"} /><button className="btn sec sm">{c.status === "pago" ? "Desfazer" : "Dar baixa"}</button></form>
                        {c.status === "aberto" && <a className="btn zap sm" target="_blank" href={waLink(c.cliente?.whatsapp, `Oi! Passando para lembrar da mensalidade de ${nomeMes(mes)} (${brl(c.valor)}), com vencimento em ${dataBR(c.vencimento)}. O Pix está no seu app Rhema 💜`)}>Lembrar</a>}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!cobr?.length && <tr><td colSpan={7} className="muted">Nenhuma cobrança neste mês. Clique em "Gerar mensalidades do mês".</td></tr>}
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
              <a className="btn sec" href={`/cobranca/${p.id}?mes=${mes}`} target="_blank">Cobrança detalhada (PDF)</a>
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
        </>
      )}

      {aba === "saidas" && (
        <>
      <section className="card">
        <div className="row between">
          <h2>Saídas de {nomeMes(mes)}</h2>
          <div className="row"><form action={repetirFixas}><input type="hidden" name="mes" value={mes} /><button className="btn sec sm">Repetir fixas do mês anterior</button></form><Janela titulo="Nova saída" className="btn sm" botao={<><Plus />Nova saída</>}>
        <form action={salvarDespesa} className="form">
          <label>Descrição<input name="descricao" required placeholder="Canva, freela de edição..." /></label>
          <label>Categoria<select name="categoria">{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Valor (R$)<input name="valor" inputMode="decimal" required /></label>
          <label>Data<input type="date" name="data" defaultValue={mes === hoje.slice(0, 7) ? hoje : `${mes}-01`} /></label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="fixa" style={{ width: "auto" }} /> Despesa fixa (todo mês)</label>
          <button className="btn wide">Lançar saída</button>
        </form>
</Janela></div>
        </div>
        <div className="tablebox">
          <table>
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {(despesas || []).map((x) => (
                <tr key={x.id}>
                  <td>{dataBR(x.data, { day: "2-digit", month: "2-digit" })}</td>
                  <td>{x.descricao}{x.fixa && <span className="tag" style={{ marginLeft: 6 }}>Fixa</span>}</td>
                  <td>{x.categoria}</td><td>{brl(x.valor)}</td>
                  <td><form action={pagarDespesa}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="pago" value={x.pago ? "0" : "1"} /><button className={`tag ${x.pago ? "ok" : "warn"}`} style={{ border: 0, cursor: "pointer" }}>{x.pago ? "Pago" : "A pagar"}</button></form></td>
                  <td><form action={apagarGestao}><input type="hidden" name="tabela" value="despesas" /><input type="hidden" name="id" value={x.id} /><input type="hidden" name="volta" value={`/painel/financeiro?aba=saidas&mes=${mes}`} /><Confirm /></form></td>
                </tr>
              ))}
              {!despesas?.length && <tr><td colSpan={6} className="muted">Nenhuma saída lançada neste mês.</td></tr>}
            </tbody>
          </table>
        </div>
        {CATEGORIAS.filter((c) => (despesas || []).some((x) => x.categoria === c)).length > 0 && (
          <div className="row">{CATEGORIAS.map((c) => { const v = (despesas || []).filter((x) => x.categoria === c).reduce((a, x) => a + Number(x.valor), 0); return v ? <span key={c} className="tag">{c}: {brl(v)}</span> : null; })}</div>
        )}
      </section>
      <section className="card">
        <h2>Caixinhas</h2>
        <div className="grid">
          {(caixinhas || []).map((cx) => {
            const ms = (movs || []).filter((m) => m.caixinha_id === cx.id);
            const saldo = ms.reduce((a, m) => a + Number(m.valor), 0);
            return (
              <div key={cx.id} className="card" >
                <span className="muted">{cx.nome}</span>
                <span className="big">{brl(saldo)}</span>
                <form action={movimentarCaixinha} className="stack" style={{ gap: 6 }}>
                  <input type="hidden" name="caixinha_id" value={cx.id} />
                  <input name="valor" inputMode="decimal" placeholder="Valor" required />
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn sm" name="tipo" value="guardar">Guardar</button>
                    <button className="btn sec sm" name="tipo" value="usar">Usar</button>
                  </div>
                </form>
                {ms.slice(0, 3).map((m) => <span key={m.id} className="muted">{dataBR(m.data, { day: "2-digit", month: "2-digit" })} · {Number(m.valor) > 0 ? "+" : ""}{brl(m.valor)}{m.descricao ? ` · ${m.descricao}` : ""}</span>)}
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}

      {aba === "equipe" && (
        <>
      <section className="card">
        <h2>Pagamento da equipe</h2>
        <div className="row between"><p className="muted">O vídeo conta no mês em que o editor marca como editado.</p><a className="btn sec sm" href="/painel/config/equipe">Pessoas e valores (Configurações)</a></div>
        {pagamentos.map(({ e, pecas, total, pago, falta }) => (
          <details key={e.id}>
            <summary className="row between" style={{ cursor: "pointer" }}>
              <span><b>{e.nome || e.email}</b> · {e.tipo_pagamento === "fixo" ? "fixo mensal" : `${pecas.length} vídeo(s) editado(s)`}</span>
              <span className="row" style={{ gap: 8 }}>
                {pago > 0 && <span className="tag ok">{brl(pago)} pago</span>}
                <b>{brl(total)}</b>
              </span>
            </summary>
            <div className="row" style={{ gap: 8, margin: "8px 0" }}>
              <a className="btn sec sm" href={`/editor?editor=${e.id}`} target="_blank">Ver painel dele</a>
              {e.tipo_pagamento !== "fixo" && falta > 0 && (
                <form action={pagarEditor} className="row" style={{ gap: 6 }}>
                  <input type="hidden" name="editor_id" value={e.id} /><input type="hidden" name="mes" value={mes} />
                  <input name="valor" defaultValue={falta.toFixed(2)} inputMode="decimal" style={{ width: 110 }} aria-label="Valor pago" />
                  <button className="btn sm">Paguei</button>
                </form>
              )}
            </div>
            {pecas.map((t: any) => <div key={t.id} className="muted">{dataBR(t.editado_em, { day: "2-digit", month: "2-digit" })} · {nomeTipo(tipoEdicao(t))} · {brl(t.valor)} · {t.titulo}{t.marca ? ` (${t.marca.nome})` : ""}{t.editor_pago_em ? " · pago" : ""}</div>)}
          </details>
        ))}
        {!pagamentos.length && <p className="muted">Nenhum vídeo editado neste mês.</p>}
      </section>
        </>
      )}
    </>
  );
}
