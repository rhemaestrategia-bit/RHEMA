"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { gerarTexto, type Provedor } from "@/lib/ia";
import { limitesMes, nomeMes, brl, FINALIZADAS } from "@/lib/format";

type Res = { ok: true; texto: string; provedor: string } | { ok: false; erro: string };
const nomeProv: Record<string, string> = { claude: "Claude", gemini: "Gemini", muse: "Muse Spark" };

async function provedorPadrao(escolhido?: string | null): Promise<Provedor | null> {
  if (escolhido) return escolhido as Provedor;
  const { data } = await db().from("config").select("*").eq("id", 1).single();
  return data?.ia_padrao === "claude" ? "claude" : "gemini";
}
async function rodar(prompt: string, sistema: string, provedor?: string | null, maxTokens?: number): Promise<Res> {
  try {
    const r = await gerarTexto({ prompt, sistema, provedor: await provedorPadrao(provedor), maxTokens });
    return { ok: true, texto: r.texto, provedor: nomeProv[r.provedor] };
  } catch (e: any) {
    return { ok: false, erro: e?.message || "A IA não respondeu. Tente de novo." };
  }
}

/** Contexto da marca: nome, nicho, ficha da marca/escola e posts recentes publicados. */
async function contextoCliente(clienteId: string, marcaId?: string | null) {
  const d = db();
  const [{ data: c }, { data: m }, { data: recentes }] = await Promise.all([
    d.from("clientes").select("*").eq("id", clienteId).single(),
    marcaId ? d.from("marcas").select("*").eq("id", marcaId).maybeSingle() : d.from("marcas").select("*").eq("cliente_id", clienteId).limit(1).maybeSingle(),
    d.from("tarefas").select("titulo,formato,legenda").eq("cliente_id", clienteId).in("etapa", FINALIZADAS).order("data_publicacao", { ascending: false }).limit(8),
  ]);
  const linhas = [
    `Cliente: ${c?.nome}${c?.tipo === "parceira" ? " (agência parceira; o conteúdo é da escola indicada)" : ""}`,
    m?.nome && m.nome !== c?.nome ? `Marca/escola: ${m.nome}` : "",
    c?.nicho ? `Nicho: ${c.nicho}` : "",
    m?.instagram ? `Instagram: ${m.instagram}` : "",
    m?.ficha ? `Sobre a marca e o tom de voz:\n${m.ficha}` : "",
    (recentes || []).length ? `Temas publicados recentemente: ${(recentes || []).map((r) => r.titulo).join("; ")}` : "",
    (recentes || []).find((r) => r.legenda) ? `Exemplo de legenda já aprovada:\n${(recentes || []).find((r) => r.legenda)!.legenda}` : "",
  ].filter(Boolean);
  return { c, m, texto: linhas.join("\n") };
}

/** Legenda, roteiro ou tema de um post. */
export async function iaPost(tarefaId: string, tipo: "legenda" | "roteiro" | "tema", extra = "", provedor?: string): Promise<Res> {
  await requireAdmin();
  const { data: t } = await db().from("tarefas").select("*").eq("id", tarefaId).single();
  if (!t) return { ok: false, erro: "Post não encontrado" };
  const ctx = await contextoCliente(t.cliente_id, t.marca_id);
  const post = [
    `Formato: ${t.formato || "post"}`,
    `Data de publicação: ${t.data_publicacao || "—"}`,
    /·\s*\d{2}\/\d{2}$/.test(t.titulo) ? "" : `Tema: ${t.titulo}`,
    t.categoria ? `Categoria: ${t.categoria}` : "", t.detalhe ? `Detalhe: ${t.detalhe}` : "",
    t.briefing ? `Briefing/roteiro:\n${t.briefing}` : "",
    t.legenda && tipo !== "legenda" ? `Legenda atual:\n${t.legenda}` : "",
    extra ? `Pedido da equipe: ${extra}` : "",
  ].filter(Boolean).join("\n");
  const pedidos = {
    legenda: "Escreva a legenda do Instagram para este post. Gancho forte na primeira linha, texto curto e escaneável, chamada para ação no final e no máximo 5 hashtags relevantes. Se for Story, escreva só 1 ou 2 frases.",
    roteiro: "Escreva um roteiro de vídeo curto (Reels de 30 a 60 segundos) para este post: gancho dos primeiros 3 segundos, falas em tópicos curtos, sugestões de cena entre colchetes e o encerramento com chamada para ação.",
    tema: "Sugira 5 temas curtos (até 7 palavras cada) para este post, um por linha, sem numeração.",
  };
  return rodar(`${ctx.texto}\n\nPost:\n${post}\n\n${pedidos[tipo]}`, "Você é a redatora de social media da Rhema.", provedor, tipo === "roteiro" ? 1500 : 900);
}

/** Pautas do mês: um tema para cada post ainda sem tema. Devolve uma linha por post, na ordem das datas. */
export async function iaPautas(clienteId: string, mes: string, extra = "", provedor?: string): Promise<Res & { ids?: string[] }> {
  await requireAdmin();
  const { ini, prox } = limitesMes(mes);
  const { data: ts } = await db().from("tarefas").select("id,titulo,formato,data_publicacao,categoria,marca:marcas(nome)").eq("cliente_id", clienteId).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao");
  const vazios = (ts || []).filter((t: any) => /·\s*\d{2}\/\d{2}$/.test(t.titulo) || !t.titulo);
  if (!vazios.length) return { ok: false, erro: "Todos os posts do mês já têm tema." };
  const ctx = await contextoCliente(clienteId);
  const ja = (ts || []).filter((t: any) => !vazios.includes(t)).map((t: any) => t.titulo);
  const lista = vazios.map((t: any, i: number) => `${i + 1}. ${t.data_publicacao} · ${t.formato || "post"}${t.marca?.nome ? ` · ${t.marca.nome}` : ""}`).join("\n");
  const r = await rodar(`${ctx.texto}\n${ja.length ? `Temas já definidos neste mês: ${ja.join("; ")}\n` : ""}Mês: ${nomeMes(mes)}. Considere datas comemorativas do Brasil que combinem com a marca.\n${extra ? `Pedido da equipe: ${extra}\n` : ""}\nSugira um tema curto (até 7 palavras) para cada um destes posts, variando os assuntos:\n${lista}\n\nResponda com exatamente ${vazios.length} linhas, uma por post, na mesma ordem, só o tema, sem numeração.`, "Você é a estrategista de conteúdo da Rhema.", provedor, 900);
  return r.ok ? { ...r, ids: vazios.map((t: any) => t.id) } : r;
}

/** Grava os temas escolhidos nos posts (um por linha, na ordem). */
export async function aplicarPautas(fd: FormData) {
  await requireAdmin();
  const ids: string[] = JSON.parse(String(fd.get("ids") || "[]"));
  const temas = String(fd.get("temas") || "").split("\n").map((l) => l.replace(/^\s*[\d\-•*.)]+\s*/, "").trim()).filter(Boolean);
  const d = db();
  for (let i = 0; i < ids.length && i < temas.length; i++) await d.from("tarefas").update({ titulo: temas[i].slice(0, 140) }).eq("id", ids[i]);
  const cliente = String(fd.get("cliente_id")), mes = String(fd.get("mes"));
  revalidatePath(`/painel/clientes/${cliente}`);
  const { redirect } = await import("next/navigation");
  redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${mes}&pautas=${Math.min(ids.length, temas.length)}`);
}

/** Análise do mês para o cliente (aparece na retrospectiva). */
export async function iaAnalise(clienteId: string, mes: string, extra = "", provedor?: string): Promise<Res> {
  await requireAdmin();
  const d = db();
  const [ya, ym] = mes.split("-").map(Number);
  const antes = new Date(Date.UTC(ya, ym - 2, 1)).toISOString().slice(0, 7);
  const { ini, prox } = limitesMes(mes);
  const [{ data: mets }, { data: ts }, ctx] = await Promise.all([
    d.from("metricas").select("*").eq("cliente_id", clienteId).in("competencia", [`${mes}-01`, `${antes}-01`]),
    d.from("tarefas").select("titulo,formato,etapa").eq("cliente_id", clienteId).gte("data_publicacao", ini).lt("data_publicacao", prox),
    contextoCliente(clienteId),
  ]);
  const a = (mets || []).find((x) => x.competencia.startsWith(mes)), b = (mets || []).find((x) => x.competencia.startsWith(antes));
  const campos = ["seguidores_ig", "seguidores_tiktok", "alcance", "visualizacoes", "interacoes", "meta_investimento", "meta_leads", "meta_conversas", "meta_cliques"];
  const nums = campos.filter((k) => a?.[k] != null).map((k) => `${k}: ${a[k]}${b?.[k] != null ? ` (mês anterior: ${b[k]})` : ""}`).join("\n");
  const pub = (ts || []).filter((t) => FINALIZADAS.includes(t.etapa));
  const r = await rodar(`${ctx.texto}\n\nMês: ${nomeMes(mes)}\nConteúdos publicados: ${pub.length} de ${(ts || []).length} previstos (${pub.map((t) => t.titulo).slice(0, 20).join("; ")})\nNúmeros do mês:\n${nums || "sem números lançados"}\n${a?.meta_investimento ? `Investimento em anúncios: ${brl(a.meta_investimento)}` : ""}\n${extra ? `Pedido da equipe: ${extra}` : ""}\n\nEscreva a análise do mês para o cliente, em até 120 palavras: o que funcionou, o que melhorar e o foco do próximo mês. Use só os números acima, sem inventar. Tom próximo e positivo, sem exagero.`, "Você é a estrategista da Rhema que fecha o relatório do mês.", provedor, 700);
  if (r.ok) await d.from("metricas").upsert({ cliente_id: clienteId, competencia: `${mes}-01`, analise_ia: r.texto }, { onConflict: "cliente_id,competencia" });
  revalidatePath("/painel/metricas");
  return r;
}

/** Mensagem de WhatsApp para um lead do CRM. */
export async function iaLead(leadId: string, extra = "", provedor?: string): Promise<Res> {
  await requireAdmin();
  const { data: l } = await db().from("leads").select("*").eq("id", leadId).single();
  if (!l) return { ok: false, erro: "Lead não encontrado" };
  const dias = Math.floor((Date.now() - new Date(l.atualizado_em).getTime()) / 864e5);
  return rodar(`Lead: ${l.nome}${l.empresa ? ` (${l.empresa})` : ""}\nEtapa no funil: ${l.etapa}\nOrigem: ${l.origem || "—"}\nModalidade: ${l.modalidade || "—"}${l.valor ? ` · proposta de ${brl(l.valor)}` : ""}\nÚltimo contato há ${dias} dias\nObservações: ${l.observacoes || "—"}\n${extra ? `Objetivo desta mensagem: ${extra}` : "Objetivo: avançar para a próxima etapa do funil."}\n\nEscreva uma mensagem curta de WhatsApp (até 5 linhas), em nome da Rhema, simpática e direta, com uma pergunta no final para facilitar a resposta. Sem parecer robô.`, "Você é a comercial da Rhema.", provedor, 500);
}

/** Testa uma IA (Configurações). */
export async function iaTestar(provedor: string): Promise<Res> {
  await requireAdmin();
  return rodar("Responda só: Tudo certo por aqui ✨", "", provedor, 50);
}

export async function salvarIaPadrao(fd: FormData) {
  await requireAdmin();
  await db().from("config").update({ ia_padrao: String(fd.get("ia_padrao") || "gemini") }).eq("id", 1);
  revalidatePath("/painel/config");
}

/** Resumo dos dados da Rhema para o assistente responder perguntas. */
async function retratoRhema() {
  const d = db();
  const hoje = new Date().toISOString().slice(0, 10);
  const mesHoje = hoje.slice(0, 7);
  const mes = mesHoje < "2027-01" ? "2027-01" : mesHoje;
  const { ini, prox } = limitesMes(mes);
  const ano = mes.slice(0, 4);
  const em14 = new Date(Date.now() + 14 * 864e5).toISOString();
  const ha3 = new Date(Date.now() - 3 * 864e5).toISOString();
  const { data: pubs } = await d.from("publicacoes").select("tipo,status,agendado_para,publicado_em,erro,cliente:clientes(nome),tarefa:tarefas(titulo)").gte("agendado_para", ha3).lt("agendado_para", em14).order("agendado_para");
  const hojeBR = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const ST: Record<string, string> = { agendado: "programado", processando: "publicando agora", publicado: "publicado", erro: "deu erro", cancelado: "cancelado" };
  const [{ data: cls }, { data: ts }, { data: comps }, { data: cobs }, { data: leads }, { data: conf }, { data: equipe }] = await Promise.all([
    d.from("clientes").select("id,nome,tipo,status,valor_mensal,modalidade").neq("status", "encerrado").order("nome"),
    d.from("tarefas").select("cliente_id,titulo,formato,etapa,data_publicacao,editor_id,drive_url,pasta_exportar").gte("data_publicacao", hoje < ini ? hoje : ini).lt("data_publicacao", prox),
    d.from("compromissos").select("titulo,tipo,inicio,cliente:clientes(nome)").gte("inicio", new Date().toISOString()).lt("inicio", em14).order("inicio"),
    d.from("cobrancas").select("valor,status,vencimento,competencia,descricao,cliente:clientes(nome)").gte("competencia", `${ano}-01-01`),
    d.from("leads").select("nome,empresa,etapa,valor,proximo_contato,atualizado_em").not("etapa", "in", "(ganho,perdido)"),
    d.from("config").select("*").eq("id", 1).single(),
    d.from("perfis").select("id,nome,email").eq("ativo", true),
  ]);
  const nomeEd = (id: string | null) => (equipe || []).find((e) => e.id === id)?.nome || "sem editor";
  const MAO: Record<string, string> = { roteiro: "equipe", gravacao: "equipe", edicao: "equipe", ajuste: "equipe", revisao: "Raphaela revisar", aprovacao: "cliente aprovar", agendado: "pronto", publicado: "pronto" };
  const porCliente = (cls || []).map((c) => {
    const lista = (ts || []).filter((t) => t.cliente_id === c.id);
    if (!lista.length) return `- ${c.nome} (${c.tipo}, ${c.status}${c.valor_mensal ? `, ${brl(c.valor_mensal)}/mês` : ""}): sem posts em ${nomeMes(mes)}`;
    const cont: Record<string, number> = {};
    lista.forEach((t) => { const k = MAO[t.etapa] || t.etapa; cont[k] = (cont[k] || 0) + 1; });
    const semPasta = lista.filter((t) => !t.drive_url).length;
    const editores = [...new Set(lista.map((t) => nomeEd(t.editor_id)))].join(", ");
    return `- ${c.nome} (${c.tipo}${c.valor_mensal ? `, ${brl(c.valor_mensal)}/mês` : ""}): ${lista.length} posts em ${nomeMes(mes)} → ${Object.entries(cont).map(([k, v]) => `${v} ${k}`).join(", ")}; ${semPasta} sem pasta de material; editores: ${editores}; próximos: ${lista.filter((t) => t.data_publicacao >= hoje).sort((a, b) => a.data_publicacao.localeCompare(b.data_publicacao)).slice(0, 3).map((t) => `${t.data_publicacao} ${t.titulo}`).join("; ") || "—"}`;
  });
  const recebido = (cobs || []).filter((c) => c.status === "pago").reduce((a, c) => a + Number(c.valor || 0), 0);
  const aberto = (cobs || []).filter((c) => c.status === "aberto");
  const metas = conf?.metas_ano || {};
  return [
    `Hoje: ${hoje}. Mês de trabalho: ${nomeMes(mes)}.`,
    `Clientes e entregas:\n${porCliente.join("\n")}`,
    `Publicações no Instagram (programadas pela plataforma, dos últimos 3 dias até daqui a 14 dias; horário de Brasília; hoje é ${hojeBR}):\n${(pubs || []).filter((x: any) => x.status !== "cancelado").map((x: any) => `- ${quando(x.agendado_para)} · ${x.cliente?.nome || "?"} · ${x.tipo} · ${x.tarefa?.titulo || ""} → ${ST[x.status] || x.status}${x.erro ? ` (${x.erro})` : ""}`).join("\n") || "- nada programado"}`,
    `Agenda dos próximos 14 dias:\n${(comps || []).map((x: any) => `- ${x.inicio.slice(0, 16).replace("T", " ")} ${x.tipo}: ${x.titulo}${x.cliente?.nome ? ` (${x.cliente.nome})` : ""}`).join("\n") || "- nada marcado"}`,
    `Financeiro ${ano}: recebido ${brl(recebido)}${metas[ano] ? ` de uma meta de ${brl(metas[ano])}` : ""}. Em aberto: ${aberto.map((c: any) => `${c.cliente?.nome || "?"} ${brl(c.valor)} vence ${c.vencimento}`).join("; ") || "nada"}.`,
    `CRM (leads abertos): ${(leads || []).map((l) => `${l.nome}${l.empresa ? ` / ${l.empresa}` : ""} – ${l.etapa}${l.valor ? ` ${brl(l.valor)}` : ""}${l.proximo_contato ? `, próximo contato ${l.proximo_contato}` : ""}`).join("; ") || "nenhum"}.`,
    `Equipe: ${(equipe || []).map((e) => e.nome || e.email).join(", ")}.`,
  ].join("\n\n");
}

/** Assistente do painel: responde perguntas com os dados da Rhema. */
export async function conversarIA(historico: { role: "user" | "assistant"; content: string }[], pergunta: string, provedor?: string): Promise<Res> {
  await requireAdmin();
  const dados = await retratoRhema();
  try {
    const r = await gerarTexto({
      prompt: pergunta,
      historico: historico.slice(-12),
      provedor: await provedorPadrao(provedor),
      maxTokens: 1500,
      sistema: `Você é a Lilás, a IA da Rhema: uma assistente simpática, organizada e direta, que conversa com a Raphaela, dona da agência. Quando perguntarem seu nome, você é a Lilás.
Responda curto e direto, em português, com listas quando ajudar. Use os dados abaixo (atualizados agora) para responder sobre clientes, entregas, posts programados e publicados, agenda, financeiro e CRM. Para saber se um post está programado ou já saiu, olhe a lista "Publicações no Instagram". Se a informação não estiver nos dados, diga que não está na plataforma, sem inventar.
Você também ajuda com ideias de conteúdo, legendas, roteiros, mensagens para clientes e estratégia.
Você não altera nada na plataforma: quando ela pedir uma mudança, diga em qual tela fazer.

DADOS DA RHEMA
${dados}`,
    });
    return { ok: true, texto: r.texto, provedor: nomeProv[r.provedor] };
  } catch (e: any) {
    return { ok: false, erro: e?.message || "A IA não respondeu." };
  }
}
