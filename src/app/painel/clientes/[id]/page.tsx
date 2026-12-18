import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { baseUrl, brl, dataBR, DIAS, horaBR, limitesMes, mesAtual, nomeMes, waLink, etapaNome, FINALIZADAS } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import Confirm from "@/components/Confirm";
import { salvarCliente, novoCodigo, criarMarca, salvarMarca, criarGrade, criarItemContrato, gerarTarefasMes, apagar } from "../../actions";

export default async function Cliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = db();
  const mes = mesAtual();
  const { ini, prox } = limitesMes(mes);
  const [{ data: c }, { data: marcas }, { data: grade }, { data: itens }, { data: servicos }, { data: tarefas }, { data: comps }, { data: cobr }] = await Promise.all([
    d.from("clientes").select("*").eq("id", id).maybeSingle(),
    d.from("marcas").select("*").eq("cliente_id", id).order("nome"),
    d.from("grade_semanal").select("*,marca:marcas(nome)").eq("cliente_id", id).order("dia_semana"),
    d.from("contrato_itens").select("*").eq("cliente_id", id),
    d.from("servicos").select("*").eq("ativo", true).order("nome"),
    d.from("tarefas").select("*,marca:marcas(nome)").eq("cliente_id", id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
    d.from("compromissos").select("*").eq("cliente_id", id).order("inicio", { ascending: false }).limit(10),
    d.from("cobrancas").select("*").eq("cliente_id", id).order("competencia", { ascending: false }).limit(12),
  ]);
  if (!c) notFound();
  const base = await baseUrl();
  const volta = `/painel/clientes/${id}`;
  const boasVindas = `Olá, ${c.nome}! Bem-vindo(a) à Rhema 💜\nPor aqui você acompanha seus conteúdos, aprova posts e vê seu financeiro.\nAcesse: ${base}/acesso/${c.codigo_acesso}\nSeu código: ${c.codigo_acesso}`;
  const ts = (tarefas || []).filter((t) => !t.extra);
  const feitas = ts.filter((t) => FINALIZADAS.includes(t.etapa)).length;
  const totalContrato = (itens || []).reduce((a, i) => a + Number(i.preco) * (i.quantidade_mes || 1), 0);

  return (
    <>
      <div className="row between">
        <div>
          <a href="/painel/clientes" className="muted">← Clientes</a>
          <h1>{c.nome}</h1>
        </div>
        <div className="row">
          <span className="tag brand">Código: {c.codigo_acesso}</span>
          <a className="btn zap" target="_blank" href={waLink(c.whatsapp, boasVindas)}>Enviar acesso no WhatsApp</a>
          <form action={novoCodigo}><input type="hidden" name="id" value={c.id} /><Confirm label="Novo código" msg="O código atual vai parar de funcionar. Continuar?" /></form>
        </div>
      </div>

      <section className="card">
        <h2>Dados e contrato</h2>
        <form action={salvarCliente} className="form">
          <input type="hidden" name="id" value={c.id} />
          <label>Nome<input name="nome" defaultValue={c.nome} required /></label>
          <label>Tipo
            <select name="tipo" defaultValue={c.tipo}><option value="social">Social media (mensal)</option><option value="parceira">Agência parceira (por demanda)</option></select>
          </label>
          <label>Status
            <select name="status" defaultValue={c.status}>
              <option value="onboarding">Onboarding</option><option value="ativo">Ativo</option><option value="pausado">Pausado</option><option value="encerrado">Encerrado</option>
            </select>
          </label>
          <label>WhatsApp<input name="whatsapp" defaultValue={c.whatsapp || ""} /></label>
          <label>E-mail<input name="email" type="email" defaultValue={c.email || ""} /></label>
          <label>Plano<input name="plano_nome" defaultValue={c.plano_nome || ""} /></label>
          <label>Valor mensal (R$)<input name="valor_mensal" inputMode="decimal" defaultValue={c.valor_mensal ?? ""} /></label>
          <label>Dia de vencimento<input name="dia_vencimento" type="number" min={1} max={28} defaultValue={c.dia_vencimento ?? 10} /></label>
          <label className="wide">Pasta do cliente no Drive<input name="drive_url" defaultValue={c.drive_url || ""} placeholder="https://drive.google.com/..." /></label>
          <label className="wide">Observações internas<textarea name="observacoes" rows={2} defaultValue={c.observacoes || ""} /></label>
          <button className="btn">Salvar</button>
        </form>
      </section>

      <section className="card">
        <div className="row between"><h2>Serviços contratados</h2>{totalContrato > 0 && <span className="muted">Soma dos itens: {brl(totalContrato)}/mês</span>}</div>
        <table>
          <thead><tr><th>Serviço</th><th>Qtd. por mês</th><th>Preço</th><th></th></tr></thead>
          <tbody>
            {(itens || []).map((i) => (
              <tr key={i.id}>
                <td>{i.descricao}</td><td>{i.quantidade_mes}</td><td>{brl(i.preco)}</td>
                <td><form action={apagar}><input type="hidden" name="tabela" value="contrato_itens" /><input type="hidden" name="id" value={i.id} /><input type="hidden" name="volta" value={volta} /><Confirm /></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        <form action={criarItemContrato} className="form">
          <input type="hidden" name="cliente_id" value={c.id} />
          <label>Serviço do catálogo
            <select name="servico_id" defaultValue=""><option value="">— outro —</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
          </label>
          <label>Descrição (se outro)<input name="descricao" /></label>
          <label>Qtd. por mês<input name="quantidade_mes" type="number" min={1} defaultValue={1} /></label>
          <label>Preço (vazio = do catálogo)<input name="preco" inputMode="decimal" /></label>
          <button className="btn sec">Adicionar</button>
        </form>
        {(servicos || []).length === 0 && <p className="muted">Dica: cadastre seus serviços em <a href="/painel/catalogo">Catálogo</a>.</p>}
      </section>

      <section className="card">
        <h2>{c.tipo === "parceira" ? "Escolas (marcas)" : "Marcas"}</h2>
        {(marcas || []).map((m) => (
          <form key={m.id} action={salvarMarca} className="form" style={{ borderBottom: "1px solid var(--linha)", paddingBottom: 12 }}>
            <input type="hidden" name="id" value={m.id} /><input type="hidden" name="cliente_id" value={c.id} />
            <label>Nome<input name="nome" defaultValue={m.nome} /></label>
            <label>Pasta no Drive<input name="drive_url" defaultValue={m.drive_url || ""} /></label>
            <label className="wide">Ficha da marca (tom, cores, fontes, o que não pode) — o editor vê<textarea name="ficha" rows={2} defaultValue={m.ficha || ""} /></label>
            <button className="btn sec sm">Salvar</button>
          </form>
        ))}
        <form action={criarMarca} className="form">
          <input type="hidden" name="cliente_id" value={c.id} />
          <label>{c.tipo === "parceira" ? "Nova escola" : "Nova marca"}<input name="nome" required /></label>
          <label>Pasta no Drive<input name="drive_url" /></label>
          <button className="btn sec">Adicionar</button>
        </form>
      </section>

      <section className="card">
        <h2>Grade semanal</h2>
        <p className="muted">Defina uma vez. Todo mês, gere as tarefas a partir dela.</p>
        <table>
          <thead><tr><th>Dia</th><th>Formato</th><th>Redes</th><th>Marca</th><th></th></tr></thead>
          <tbody>
            {(grade || []).map((g: any) => (
              <tr key={g.id}>
                <td>{DIAS[g.dia_semana]}</td><td>{g.formato}</td><td>{g.redes}</td><td>{g.marca?.nome || "—"}</td>
                <td><form action={apagar}><input type="hidden" name="tabela" value="grade_semanal" /><input type="hidden" name="id" value={g.id} /><input type="hidden" name="volta" value={volta} /><Confirm /></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        <form action={criarGrade} className="form">
          <input type="hidden" name="cliente_id" value={c.id} />
          <label>Dia<select name="dia_semana">{DIAS.map((dn, i) => <option key={i} value={i}>{dn}</option>)}</select></label>
          <label>Formato<input name="formato" placeholder="Vídeo, Foto, Carrossel..." required /></label>
          <label>Redes<input name="redes" placeholder="Instagram + TikTok" /></label>
          <label>Marca<select name="marca_id" defaultValue={marcas?.[0]?.id || ""}>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
          <button className="btn sec">Adicionar</button>
        </form>
      </section>

      <section className="card">
        <div className="row between">
          <h2>Tarefas de {nomeMes(mes)} {ts.length > 0 && <span className="muted">· {feitas} de {ts.length} entregues</span>}</h2>
          <form action={gerarTarefasMes} className="row">
            <input type="hidden" name="cliente_id" value={c.id} />
            <input type="month" name="mes" defaultValue={mes} style={{ width: 170 }} />
            <button className="btn">Gerar tarefas pela grade</button>
          </form>
        </div>
        <div className="tablebox">
          <table>
            <thead><tr><th>Data</th><th>Peça</th><th>Etapa</th><th>Aprovação</th></tr></thead>
            <tbody>
              {(tarefas || []).map((t: any) => (
                <tr key={t.id}>
                  <td>{dataBR(t.data_publicacao, { weekday: "short", day: "2-digit", month: "2-digit" })}</td>
                  <td><a href={`/painel/tarefas/${t.id}`}>{t.titulo}</a>{t.extra && <span className="tag warn" style={{ marginLeft: 6 }}>Extra</span>}</td>
                  <td>{etapaNome(t.etapa)}</td>
                  <td>{t.aprovado_em ? `${dataBR(t.aprovado_em)} · ${t.aprovado_por || ""}` : <CopyButton text={`${base}/aprovar/${t.token_aprovacao}`} label="Link" className="btn sec sm" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        <section className="card">
          <div className="row between"><h2>Compromissos</h2><a href="/painel/agenda" className="btn sec sm">+ Agendar</a></div>
          {(comps || []).map((x) => (
            <div key={x.id} className="row between"><span>{dataBR(x.inicio)} {horaBR(x.inicio)} · {x.titulo}</span>{x.realizado && <span className="tag ok">Realizado</span>}</div>
          ))}
          {!comps?.length && <p className="muted">Nenhum compromisso.</p>}
        </section>
        <section className="card">
          <div className="row between"><h2>Cobranças</h2><a href="/painel/financeiro" className="btn sec sm">Financeiro</a></div>
          {(cobr || []).map((x) => (
            <div key={x.id} className="row between"><span>{nomeMes(x.competencia.slice(0, 7))} · {brl(x.valor)}</span><span className={`tag ${x.status === "pago" ? "ok" : "warn"}`}>{x.status === "pago" ? "Pago" : "Em aberto"}</span></div>
          ))}
          {!cobr?.length && <p className="muted">Nenhuma cobrança.</p>}
        </section>
      </div>
    </>
  );
}
