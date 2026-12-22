import Cronograma from "./Cronograma";
import { notFound } from "next/navigation";
import { CampoMes, CampoData } from "@/components/Campos";
import { db } from "@/lib/db";
import { corCliente, baseUrl, brl, dataBR, DIAS, horaBR, limitesMes, mesAtual, nomeMes, waLink, etapaNome, FINALIZADAS } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import Confirm from "@/components/Confirm";
import Avatar from "@/components/Avatar";
import FotoPerfil from "@/components/FotoPerfil";
import Janela from "@/components/Janela";
import HistoricoParceira from "@/components/HistoricoParceira";
import IdentidadeMarca, { listaCores } from "@/components/IdentidadeMarca";
import { Plus, Pencil, FolderOpen } from "lucide-react";
import { salvarCliente, novoCodigo, enviarLogo, removerLogo, apagarCliente, gerarCronograma, criarMarca, salvarMarca, criarGrade, gerarTarefasMes, apagar } from "../../actions";
import { salvarEditorPadrao } from "../../actions";
import { COMBINADOS_MODELO, aceitePendente } from "@/lib/contrato";
import { salvarGrupoWhatsapp, salvarAprovacaoInterna } from "../../actions-gestao";
import { salvarContrato, salvarEntregavel, apagarGestao } from "../../actions-gestao";
import { ETAPAS } from "@/lib/format";

const STATUS_CONTRATO: Record<string, string> = { rascunho: "Rascunho", ativo: "Ativo", assinado: "Assinado", concluido: "Concluído", cancelado: "Cancelado" };

export default async function Cliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string; erro?: string; ano?: string; gerou?: string; mes?: string; salvo?: string }> }) {
  const sp = await searchParams;
  const aba = sp.aba || (sp.erro ? "acesso" : "visao");
  const { id } = await params;
  const d = db();
  const mes = mesAtual();
  const { ini, prox } = limitesMes(mes);
  const { data: editoresC } = await db().from("perfis").select("id,nome,email").eq("ativo", true).order("nome");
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
  const { data: contratos } = await d.from("contratos").select("*,entregaveis:contrato_entregaveis(*)").eq("cliente_id", id).order("inicio", { ascending: false, nullsFirst: false });
  const { data: entregues } = await d.from("tarefas").select("formato,data_publicacao").eq("cliente_id", id).in("etapa", ["agendado", "publicado"]);
  const contaEntregues = (ct: any, formato: string) =>
    (entregues || []).filter((t) => (t.formato || "").toLowerCase() === formato.toLowerCase() && (!ct.inicio || t.data_publicacao >= ct.inicio) && (!ct.fim || t.data_publicacao <= ct.fim)).length;
  if (!c) notFound();
  const { data: tiposAg } = await d.from("tipos_agendamento").select("nome,slug").eq("ativo", true).order("criado_em");
  const base = await baseUrl();
  const anoCron = sp.ano || String(Math.max(Number(mes.slice(0, 4)), 2027));
  const mesesAno = Array.from({ length: 12 }, (_, i) => `${anoCron}-${String(i + 1).padStart(2, "0")}`);
  const { data: cron } = await d.from("tarefas").select("data_publicacao,formato,etapa").eq("cliente_id", id).gte("data_publicacao", `${anoCron}-01-01`).lte("data_publicacao", `${anoCron}-12-31`);
  const volta = `/painel/clientes/${id}?aba=${aba}`;
  const linkAcesso = `${base}/acesso/${c.codigo_acesso}`;
  const primeiroNome = (c.contato_nome || c.nome || "").split(" ")[0];
  const boasVindas = `Olá, ${primeiroNome}! 💜 Este é o seu acesso ao app da Rhema.\n\nAbra o link: ${linkAcesso}\nSeu código: ${c.codigo_acesso}\n\nPor lá você acompanha seus conteúdos, aprova os posts, vê a agenda e o financeiro. Depois de entrar, adicione o app à tela inicial do celular.`;
  const ts = (tarefas || []).filter((t) => !t.extra);
  const feitas = ts.filter((t) => FINALIZADAS.includes(t.etapa)).length;

  return (
    <>
      <div className="card-cab">
        <div className="cli" style={{ gap: 16 }}>
          <FotoPerfil action={enviarLogo} campos={{ id: c.id, volta: `/painel/clientes/${c.id}` }}><Avatar c={c} size={64} /></FotoPerfil>
          <div className="stack" style={{ gap: 4 }}>
            <a href="/painel/clientes" className="apagado">← Clientes</a>
            <h1>{c.nome}</h1>
            <span className="row" style={{ gap: 6 }}><span className="tag">{c.tipo === "parceira" ? "Parceira · por demanda" : `Social media · ${brl(c.valor_mensal)}/mês`}</span>{ts.length > 0 && <span className="tag brand">{feitas} de {ts.length} entregas no mês</span>}</span>
          </div>
        </div>
        <div className="row">
          <a className="btn sec" href={`/painel/producao?cliente=${c.id}`}>Ver produção</a>
          <a className="btn sec" href={`/painel/metricas?cliente=${c.id}`}>Métricas</a>
          <a className="btn sec" target="_blank" href={`/calendario/${c.id}`}>Calendário (PDF)</a>
          <a className="btn sec" target="_blank" href={`/api/ver-app?cliente=${c.id}`}>Ver app do cliente</a>
          <a className="btn zap" target="_blank" href={waLink(c.whatsapp, boasVindas)}>Enviar acesso</a>
          <form action={apagarCliente}><input type="hidden" name="id" value={c.id} /><Confirm titulo="Apagar cliente" msg={`Apagar ${c.nome} de vez? Somem junto as tarefas, contratos, cobranças, grade e métricas dele. Se ele só saiu, prefira mudar o status para Encerrado.`} /></form>
        </div>
      </div>
      <nav className="subtabs">
        {([["visao", "Mês atual"], ["cronograma", "Cronograma"], ["conteudo", "Grade e marcas"], ["contratos", "Contratos e dados"], ["acesso", "Acesso e agenda"]] as const).map(([k, n]) => <a key={k} href={`/painel/clientes/${c.id}?aba=${k}`} className={aba === k ? "on" : ""}>{n}</a>)}
      </nav>

      {aba === "visao" && (
        <>
      {c.tipo === "parceira" && <HistoricoParceira clienteId={c.id} />}
      <section className="card">
        <div className="row between">
          <h2>Tarefas de {nomeMes(mes)} {ts.length > 0 && <span className="muted">· {feitas} de {ts.length} entregues</span>}</h2>
          <form action={gerarTarefasMes} className="row">
            <input type="hidden" name="cliente_id" value={c.id} />
            <CampoMes name="mes" valor={mes} />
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
                  <td>{t.aprovado_em ? `${dataBR(t.aprovado_em)} · ${t.aprovado_por || ""}` : <span className="muted">{t.etapa === "aprovacao" ? "Esperando o cliente" : "—"}</span>}</td>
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
      )}

      {aba === "cronograma" && <Cronograma c={c} mes={/^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : (mesAtual() < "2027-01" ? "2027-01" : mesAtual())} marcas={marcas || []} grade={grade || []} sp={sp as any} />}
      {aba === "conteudo" && (
        <>
      <section className="card">
        <form action={salvarEditorPadrao} className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <input type="hidden" name="id" value={c.id} />
          <b>Editor deste cliente</b>
          <select name="editor_padrao_id" defaultValue={c.editor_padrao_id || ""} style={{ maxWidth: 240 }}><option value="">Escolher em cada peça</option>{(editoresC || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select>
          <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" name="aplicar" style={{ width: "auto" }} /> aplicar também nas peças que ainda não foram editadas</label>
          <button className="btn sec sm">Salvar</button>
        </form>
        <p className="muted" style={{ margin: 0 }}>Toda peça nova deste cliente já vai para esse editor e aparece no painel dele.</p>
      </section>
      <section className="card">
        <div className="card-cab">
          <h2>Cronograma do ano</h2>
          <form className="row"><input type="hidden" name="aba" value="conteudo" /><select name="ano" defaultValue={anoCron} style={{ width: 110 }}>{["2026", "2027", "2028"].map((a) => <option key={a}>{a}</option>)}</select><button className="btn sec sm">Ver</button></form>
        </div>
        {sp.gerou && <span className="tag ok" style={{ alignSelf: "flex-start" }}>{sp.gerou} peças criadas</span>}
        <div className="ano">
          {mesesAno.map((m) => {
            const doMes = (cron || []).filter((t) => t.data_publicacao.startsWith(m));
            const prontas = doMes.filter((t) => FINALIZADAS.includes(t.etapa)).length;
            const formatos = [...new Set(doMes.map((t) => t.formato || "Peça"))];
            return (
              <a key={m} href={`/painel/producao?cliente=${c.id}`} className={`mes ${m === mes ? "atual" : ""}`}>
                <b>{nomeMes(m).split(" ")[0]}</b>
                <span className="big" style={{ fontSize: 22 }}>{doMes.length}</span>
                <span className="apagado">{doMes.length ? formatos.map((f) => `${doMes.filter((t) => (t.formato || "Peça") === f).length} ${f.toLowerCase()}`).join(" · ") : "nada ainda"}</span>
                {doMes.length > 0 && <div className="bar"><div style={{ width: `${(prontas / doMes.length) * 100}%`, background: corCliente(c) }} /></div>}
              </a>
            );
          })}
        </div>
        <form action={gerarCronograma} className="row" style={{ gap: 8 }}>
          <input type="hidden" name="cliente_id" value={c.id} />
          <CampoMes name="de" valor={`${anoCron}-01`} rotulo="De" />
          <CampoMes name="ate" valor={`${anoCron}-12`} rotulo="até" />
          <button className="btn" disabled={!(grade || []).length} title={(grade || []).length ? "" : "Monte a grade semanal primeiro"}>Gerar pela grade</button>
        </form>
        <p className="apagado">Cria uma peça para cada dia da grade. Não duplica o que já existe, então pode gerar de novo depois de mudar a grade.</p>
      </section>
      <section className="card">
        <h2>Grade semanal</h2>
        <p className="muted">Defina uma vez. Todo mês, gere as tarefas a partir dela.</p>
        <table>
          <thead><tr><th>Publica</th><th>Edita</th><th>Formato</th><th>Redes</th><th>Marca</th><th></th></tr></thead>
          <tbody>
            {(grade || []).map((g: any) => (
              <tr key={g.id}>
                <td>{DIAS[g.dia_semana]}</td><td>{g.dia_edicao != null ? DIAS[g.dia_edicao] : "2 dias antes"}</td><td>{g.formato}</td><td>{g.redes}</td><td>{g.marca?.nome || "—"}</td>
                <td><form action={apagar}><input type="hidden" name="tabela" value="grade_semanal" /><input type="hidden" name="id" value={g.id} /><input type="hidden" name="volta" value={volta} /><Confirm /></form></td>
              </tr>
            ))}
          </tbody>
        </table>
        <form action={criarGrade} className="form">
          <input type="hidden" name="cliente_id" value={c.id} />
          <label>Dia de publicar<select name="dia_semana">{DIAS.map((dn, i) => <option key={i} value={i}>{dn}</option>)}</select></label>
          <label>Dia de editar<select name="dia_edicao" defaultValue=""><option value="">2 dias antes</option>{DIAS.map((dn, i) => <option key={i} value={i}>{dn}</option>)}</select></label>
          <label>Formato<input name="formato" placeholder="Vídeo, Foto, Carrossel..." required /></label>
          <label>Redes<input name="redes" placeholder="Instagram + TikTok" /></label>
          <label>Marca<select name="marca_id" defaultValue={marcas?.[0]?.id || ""}>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
          <button className="btn sec">Adicionar</button>
        </form>
      </section>
      <section className="card">
        <div className="card-cab">
          <h2>{c.tipo === "parceira" ? `Escolas (${(marcas || []).length})` : "Marcas"}</h2>
          <Janela titulo={c.tipo === "parceira" ? "Nova escola" : "Nova marca"} className="btn sm" botao={<><Plus />{c.tipo === "parceira" ? "Nova escola" : "Nova marca"}</>}>
            <FormMarca clienteId={c.id} />
          </Janela>
        </div>
        <div className="marcas-grade">
          {(marcas || []).map((m) => (
            <div key={m.id} className="marca-card">
              <div className="row between" style={{ flexWrap: "nowrap" }}>
                <span className="cli">
                  {m.logo_url ? <img src={m.logo_url} alt="" className="avatar" style={{ width: 40, height: 40, objectFit: "cover" }} /> : <span className="avatar ini" style={{ width: 40, height: 40, ["--c" as any]: listaCores(m.cores)[0] || corCliente(c) }}>{m.nome.slice(0, 2).toUpperCase()}</span>}
                  <span className="stack" style={{ gap: 0 }}><b>{m.nome}</b>{m.instagram && <a href={`https://instagram.com/${m.instagram}`} target="_blank" className="apagado">@{m.instagram}</a>}</span>
                </span>
                <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                  {m.drive_url && <a href={m.drive_url} target="_blank" className="icone-btn sm" title="Pasta no Drive" aria-label="Pasta no Drive"><FolderOpen /></a>}
                  <Janela titulo={`Editar ${m.nome}`} className="icone-btn sm" botao={<Pencil />}>
                    <FormMarca clienteId={c.id} m={m} />
                  </Janela>
                  <form action={apagar}><input type="hidden" name="tabela" value="marcas" /><input type="hidden" name="id" value={m.id} /><input type="hidden" name="volta" value={`/painel/clientes/${c.id}?aba=conteudo`} /><Confirm /></form>
                </span>
              </div>
              <IdentidadeMarca m={m} />
            </div>
          ))}
          {!marcas?.length && <div className="vazio-box">{c.tipo === "parceira" ? "Cadastre as escolas com logo, cores e fontes: o editor vê tudo na peça." : "Nenhuma marca ainda."}</div>}
        </div>
      </section>
        </>
      )}

      {aba === "contratos" && (
        <>
      <section className="card">
        <h2>Contratos</h2>
        {(contratos || []).map((ct: any) => {
          const hoje = new Date().toISOString().slice(0, 10);
          const vencido = ct.fim && ct.fim < hoje && ["ativo", "assinado"].includes(ct.status);
          return (
            <div key={ct.id} className="stack" style={{ gap: 10, paddingBottom: 14, borderBottom: "1px solid var(--linha)" }}>
              <div className="row between">
                <b>{ct.titulo}</b>
                <span className={`tag ${vencido ? "erro" : ["ativo", "assinado"].includes(ct.status) ? "ok" : ""}`}>{vencido ? "Vencido" : STATUS_CONTRATO[ct.status]}</span>
              </div>
              <span className="muted">{brl(ct.valor)}{ct.forma_pagamento ? ` · ${ct.forma_pagamento}` : ""} · {ct.inicio ? dataBR(ct.inicio) : "sem início"} — {ct.fim ? dataBR(ct.fim) : "sem término"}{ct.drive_url && <> · <a href={ct.drive_url} target="_blank">abrir no Drive</a></>}</span>
              {ct.combinados?.trim() && (aceitePendente(ct) ? <span className="tag warn" style={{ alignSelf: "flex-start" }}>Combinados: aguardando aceite do cliente</span> : <span className="tag ok" style={{ alignSelf: "flex-start" }}>Combinados aceitos por {ct.aceito_por || "cliente"} em {dataBR(ct.aceito_em)}</span>)}
              {ct.entregaveis_texto?.trim() && <ul className="ct-lista">{ct.entregaveis_texto.split("\n").map((l: string) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean).map((l: string, i: number) => <li key={i}>{l}</li>)}</ul>}
              <details>
                <summary className="muted" style={{ cursor: "pointer" }}>Editar contrato, entregáveis e combinados</summary>
                <form key={`${ct.id}-${ct.status}-${ct.fim}`} action={salvarContrato} className="form" style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={ct.id} /><input type="hidden" name="cliente_id" value={c.id} />
                  <label>Título<input name="titulo" defaultValue={ct.titulo} /></label>
                  <label>Valor (R$)<input name="valor" inputMode="decimal" defaultValue={ct.valor ?? ""} /></label>
                  <label>Forma de pagamento<input name="forma_pagamento" defaultValue={ct.forma_pagamento || ""} /></label>
                  <label>Início<input type="date" name="inicio" defaultValue={ct.inicio || ""} /></label>
                  <label>Fim<input type="date" name="fim" defaultValue={ct.fim || ""} /></label>
                  <label>Status<select name="status" defaultValue={ct.status}>{Object.entries(STATUS_CONTRATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="wide">Link do contrato no Drive<input name="drive_url" defaultValue={ct.drive_url || ""} /></label>
                  <label className="wide">Entregáveis (um por linha; aparece como lista no app)<textarea name="entregaveis_texto" rows={5} defaultValue={ct.entregaveis_texto || ""} placeholder={"8 Reels por mês\n1 gravação por mês\nRelatório mensal"} /></label>
                  <label className="wide">Combinados (o cliente lê no app e toca em “Li e estou de acordo”)<textarea name="combinados" rows={10} defaultValue={ct.combinados || COMBINADOS_MODELO} /></label>
                  {ct.aceito_em && <label className="wide row" style={{ gap: 8 }}><input type="checkbox" name="novo_aceite" style={{ width: 18, height: 18 }} />Mudei algo importante: pedir que o cliente aceite de novo</label>}
                  <button className="btn sec">Salvar contrato</button>
                </form>

                <form action={apagarGestao} style={{ marginTop: 10 }}><input type="hidden" name="tabela" value="contratos" /><input type="hidden" name="id" value={ct.id} /><input type="hidden" name="volta" value={volta} /><Confirm label="Apagar contrato" msg="Apagar este contrato?" /></form>
              </details>
            </div>
          );
        })}
        {!contratos?.length && <p className="muted">Nenhum contrato cadastrado.</p>}
        <details>
          <summary className="btn sec sm" style={{ listStyle: "none", display: "inline-flex" }}>+ Novo contrato</summary>
          <form action={salvarContrato} className="form" style={{ marginTop: 10 }}>
            <input type="hidden" name="cliente_id" value={c.id} />
            <label>Título<input name="titulo" required placeholder="Contrato 6 meses" /></label>
            <label>Valor mensal (R$)<input name="valor" inputMode="decimal" /></label>
            <label>Forma de pagamento<input name="forma_pagamento" defaultValue="Pix" /></label>
            <label>Início<input type="date" name="inicio" /></label>
            <label>Fim<input type="date" name="fim" /></label>
            <label>Status<select name="status" defaultValue="ativo">{Object.entries(STATUS_CONTRATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="wide">Link do contrato no Drive<input name="drive_url" /></label>
            <label className="wide">Entregáveis (um por linha)<textarea name="entregaveis_texto" rows={5} placeholder={"8 Reels por mês\n1 gravação por mês\nRelatório mensal"} /></label>
            <label className="wide">Combinados (o cliente lê no app e aceita)<textarea name="combinados" rows={10} defaultValue={COMBINADOS_MODELO} /></label>
            <button className="btn">Criar contrato</button>
          </form>
        </details>
      </section>
      <section className="card">
        <h2>Dados e contrato</h2>
        <form key={[c.tipo, c.status, c.modalidade, c.valor_mensal, c.dia_vencimento, c.etapa_inicial, c.cor].join("|")} action={salvarCliente} className="form">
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
          <label>Modalidade
            <select name="modalidade" defaultValue={c.modalidade || "recorrente"}><option value="recorrente">Recorrente</option><option value="avulso">Avulso</option></select>
          </label>
          <label>Contato responsável<input name="contato_nome" defaultValue={c.contato_nome || ""} /></label>
          <label>CNPJ ou CPF (para a nota)<input name="documento" defaultValue={c.documento || ""} /></label>
          <label>Razão social ou nome completo<input name="razao_social" defaultValue={c.razao_social || ""} /></label>
          <label>WhatsApp<input name="whatsapp" defaultValue={c.whatsapp || ""} /></label>
          <label>E-mail<input name="email" type="email" defaultValue={c.email || ""} /></label>
          <label>Plano<input name="plano_nome" defaultValue={c.plano_nome || ""} /></label>
          <label>Valor mensal (R$)<input name="valor_mensal" inputMode="decimal" defaultValue={c.valor_mensal ?? ""} /></label>
          <label>Dia de vencimento<input name="dia_vencimento" type="number" min={1} max={28} defaultValue={c.dia_vencimento ?? 10} /></label>
          <label>Cor no calendário<input type="color" name="cor" defaultValue={c.cor || "#7c4dbe"} style={{ height: 44, padding: 4 }} /></label>
          <label>Etapa inicial das tarefas
            <select name="etapa_inicial" defaultValue={c.etapa_inicial || "roteiro"}>{ETAPAS.filter((e) => ["roteiro", "gravacao", "edicao"].includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>
          </label>
          <label className="wide">Endereço<input name="endereco" defaultValue={c.endereco || ""} /></label>
          <label className="wide">Pasta do cliente no Drive<input name="drive_url" defaultValue={c.drive_url || ""} placeholder="https://drive.google.com/..." /></label>
          <label className="wide">Observações internas<textarea name="observacoes" rows={2} defaultValue={c.observacoes || ""} /></label>
          <button className="btn">Salvar</button>
        </form>
      </section>
        </>
      )}

      {aba === "acesso" && (
        <>
      <section className="card">
        <h2>Acesso do cliente</h2>
        <p className="muted">O cliente entra só com este link ou com o código. Não precisa de e-mail nem senha.</p>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <span className="tag brand" style={{ fontSize: 18, letterSpacing: 2 }}>{c.codigo_acesso}</span>
          <code style={{ wordBreak: "break-all" }}>{linkAcesso}</code>
        </div>
        <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", opacity: 0.85, margin: "12px 0" }}>{boasVindas}</pre>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <CopyButton text={boasVindas} label="Copiar mensagem" />
          <CopyButton text={linkAcesso} label="Copiar link" className="btn sec sm" />
          <a className="btn zap" target="_blank" href={waLink(c.whatsapp, boasVindas)}>Enviar no WhatsApp</a>
        </div>
        <form action={salvarGrupoWhatsapp} className="row" style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <input type="hidden" name="id" value={c.id} />
          <label style={{ flex: 1, minWidth: 240 }}>Link do grupo do cliente no WhatsApp (aparece em Info, no app)<input name="grupo_whatsapp" defaultValue={c.grupo_whatsapp || ""} placeholder="https://chat.whatsapp.com/..." /></label>
          <button className="btn sec sm" style={{ alignSelf: "flex-end" }}>Salvar</button>
        </form>
        <form action={salvarAprovacaoInterna} className="row" style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <input type="hidden" name="id" value={c.id} />
          <label style={{ flex: 1, minWidth: 240 }}>Aprovação pela Rhema até (posts com publicação até essa data não vão para o cliente aprovar)<input type="date" name="aprovacao_interna_ate" defaultValue={c.aprovacao_interna_ate || ""} /></label>
          <button className="btn sec sm" style={{ alignSelf: "flex-end" }}>Salvar</button>
        </form>
      </section>
      <section className="card">
        <h2>Foto de perfil e cor</h2>
        <div className="row" style={{ gap: 16, alignItems: "center" }}>
          <Avatar c={c} size={72} />
          <form action={enviarLogo} className="row" style={{ flex: 1, minWidth: 240 }}>
            <input type="hidden" name="id" value={c.id} />
            <input type="file" name="logo" accept="image/*" required style={{ flex: 1, minWidth: 180 }} />
            <button className="btn sm">Enviar foto</button>
          </form>
          {c.logo_url && <form action={removerLogo}><input type="hidden" name="id" value={c.id} /><button className="btn sec sm">Tirar foto</button></form>}
        </div>
        {sp.erro === "logo" && <p className="erro">Use uma imagem (PNG ou JPG) de até 4 MB.</p>}
        <p className="apagado">A cor do cliente fica em "Dados e contrato" e aparece no calendário, na produção e nas métricas.</p>
      </section>
      <section className="card">
        <h2>Agendar com {c.nome}</h2>
        <p className="muted">O link já vai com o nome do cliente. Ele escolhe o horário e o evento entra na sua agenda e na dele.</p>
        <div className="row">
          {(tiposAg || []).map((t) => {
            const link = `${base}/agendar/${t.slug}?c=${c.id}`;
            return (
              <div key={t.slug} className="row" style={{ gap: 6, background: "var(--ameixa-2)", padding: 6, borderRadius: 999 }}>
                <span style={{ padding: "0 8px", fontWeight: 600 }}>{t.nome}</span>
                <a className="btn zap sm" target="_blank" href={waLink(c.whatsapp, `Oi! Escolha o melhor horário para ${t.nome.toLowerCase()} com a Rhema: ${link}`)}>WhatsApp</a>
                <CopyButton text={link} label="Copiar" className="btn sec sm" />
              </div>
            );
          })}
        </div>
      </section>
        </>
      )}
    </>
  );
}

function FormMarca({ clienteId, m }: { clienteId: string; m?: any }) {
  return (
    <form action={m ? salvarMarca : criarMarca} className="form">
      {m && <input type="hidden" name="id" value={m.id} />}
      <input type="hidden" name="cliente_id" value={clienteId} />
      <label>Nome<input name="nome" required defaultValue={m?.nome || ""} /></label>
      <label>Instagram<input name="instagram" defaultValue={m?.instagram ? `@${m.instagram}` : ""} placeholder="@escola" /></label>
      <label>Fonte dos títulos<input name="fonte_titulo" defaultValue={m?.fonte_titulo || ""} placeholder="Ex.: Montserrat" /></label>
      <label>Fonte dos textos<input name="fonte_texto" defaultValue={m?.fonte_texto || ""} placeholder="Ex.: Open Sans" /></label>
      <label className="wide">Cores (códigos separados por vírgula)<input name="cores" defaultValue={m?.cores || ""} placeholder="#1E3A8A, #FACC15, #FFFFFF" /></label>
      <label>Pasta da marca no Drive<input name="drive_url" defaultValue={m?.drive_url || ""} placeholder="https://drive.google.com/drive/folders/..." /></label>
      <label>Link do logo no Drive<input name="logo_link" defaultValue={m?.logo_url || ""} placeholder="Drive: botão direito no arquivo → Compartilhar → Copiar link" /></label>
      <p className="apagado wide" style={{ margin: 0 }}>Tudo fica no seu Drive: a plataforma só guarda os links, então continua leve. Deixe o logo como "Qualquer pessoa com o link pode ver".</p>
      <label className="wide">Regras da marca (tom, o que pode e o que não pode)<textarea name="ficha" rows={3} defaultValue={m?.ficha || ""} /></label>
      <button className="btn">Salvar</button>
    </form>
  );
}
