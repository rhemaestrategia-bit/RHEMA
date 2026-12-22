"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { limitesMes, mesAtual, nomeMes, brl, PALETA_CLIENTES } from "@/lib/format";
import { notificar } from "@/lib/notify";
import { criarEvento, apagarEvento, pastaDaTarefa } from "@/lib/google";

const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  const t = v == null ? "" : String(v).trim();
  return t === "" ? null : t;
};
const n = (fd: FormData, k: string) => {
  const v = s(fd, k);
  if (v == null) return null;
  // aceita "200.000", "200.000,00", "200 mil", "R$ 1.500" e "1500.50"
  let t = v.toLowerCase().replace(/r\$|\s/g, "");
  const mil = /mil$/.test(t); t = t.replace(/mil$/, "");
  const num0 = t.includes(",") ? Number(t.replace(/\./g, "").replace(",", ".")) : /^\d{1,3}(\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, "")) : Number(t);
  const num = mil ? num0 * 1000 : num0;
  return Number.isFinite(num) ? num : 0;
};

async function evento(tarefaId: string, autor: string, tipo: string, mensagem?: string | null) {
  await db().from("tarefa_eventos").insert({ tarefa_id: tarefaId, autor, tipo, mensagem: mensagem || null });
}

// Avisos automáticos quando uma tarefa muda de etapa ou de editor
async function avisarTarefa(id: string, etapaNova?: string | null, editorNovo?: string | null) {
  const { data: t } = await db().from("tarefas").select("titulo,cliente_id,token_aprovacao,editor_id").eq("id", id).single();
  if (!t) return;
  if (etapaNova === "aprovacao")
    await notificar({ cliente: t.cliente_id }, { titulo: "Post esperando sua aprovação", texto: t.titulo, url: "/app/aprovacoes" });
  if (etapaNova === "publicado") await notificar({ cliente: t.cliente_id }, { titulo: "Post publicado ✨", texto: t.titulo, url: "/app/agenda" });
  if (editorNovo) await notificar({ perfis: [editorNovo] }, { titulo: "Nova tarefa para você", texto: t.titulo, url: "/editor" });
}

// ---------- Clientes ----------
export async function criarCliente(fd: FormData) {
  await requireAdmin();
  const tipo = s(fd, "tipo") || "social";
  const { data: usadas } = await db().from("clientes").select("cor").neq("status", "encerrado");
  const emUso = new Set((usadas || []).map((x) => (x.cor || "").toLowerCase()));
  const cor = PALETA_CLIENTES.find((c) => !emUso.has(c.toLowerCase())) || PALETA_CLIENTES[(usadas || []).length % PALETA_CLIENTES.length];
  const { data, error } = await db()
    .from("clientes")
    .insert({
      cor,
      nome: s(fd, "nome"),
      tipo,
      whatsapp: s(fd, "whatsapp"),
      email: s(fd, "email"),
      plano_nome: s(fd, "plano_nome"),
      valor_mensal: n(fd, "valor_mensal") ?? 0,
      dia_vencimento: n(fd, "dia_vencimento") ?? 10,
    })
    .select("id,nome")
    .single();
  if (error) throw new Error(error.message);
  // Cliente comum já nasce com uma marca de mesmo nome
  if (tipo === "social") await db().from("marcas").insert({ cliente_id: data.id, nome: data.nome });
  const foto = fd.get("logo") as File | null;
  if (foto && foto.size && foto.size <= 4 * 1024 * 1024 && foto.type.startsWith("image/")) {
    const ext = (foto.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
    const url = await guardarImagem(`${data.id}-${Date.now()}.${ext}`, foto);
    if (url) await db().from("clientes").update({ logo_url: url }).eq("id", data.id);
  }
  redirect(`/painel/clientes/${data.id}?aba=acesso`);
}

export async function salvarCliente(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  await db()
    .from("clientes")
    .update({
      nome: s(fd, "nome"),
      tipo: s(fd, "tipo"),
      documento: s(fd, "documento"),
      razao_social: s(fd, "razao_social"),
      whatsapp: s(fd, "whatsapp"),
      email: s(fd, "email"),
      status: s(fd, "status"),
      plano_nome: s(fd, "plano_nome"),
      valor_mensal: n(fd, "valor_mensal") ?? 0,
      dia_vencimento: n(fd, "dia_vencimento") ?? 10,
      drive_url: s(fd, "drive_url"),
      observacoes: s(fd, "observacoes"),
      contato_nome: s(fd, "contato_nome"),
      endereco: s(fd, "endereco"),
      cor: s(fd, "cor") || undefined,
      modalidade: s(fd, "modalidade") || "recorrente",
      etapa_inicial: s(fd, "etapa_inicial") || "roteiro",
    })
    .eq("id", id);
  revalidatePath("/painel", "layout");
  redirect(`/painel/clientes/${id}?aba=contratos`);
}

export async function novoCodigo(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const codigo = Math.random().toString(36).slice(2, 8).toUpperCase();
  await db().from("clientes").update({ codigo_acesso: codigo }).eq("id", id);
  revalidatePath(`/painel/clientes/${id}`);
}

function dadosMarca(fd: FormData) {
  const ig = (s(fd, "instagram") || "").replace(/^.*instagram\.com\//, "").replace(/[@/]/g, "").trim();
  return { nome: s(fd, "nome"), drive_url: s(fd, "drive_url"), ficha: s(fd, "ficha"), fonte_titulo: s(fd, "fonte_titulo"), fonte_texto: s(fd, "fonte_texto"), cores: s(fd, "cores"), instagram: ig || null, logo_url: imagemDoLink(s(fd, "logo_link")) };
}

/** Link do Drive vira endereço de miniatura leve (não guarda arquivo na plataforma). */
function imagemDoLink(link?: string | null) {
  if (!link) return null;
  const id = (link.match(/\/d\/([\w-]{20,})/) || link.match(/[?&]id=([\w-]{20,})/) || [])[1];
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w400` : link;
}

async function logoDaMarca(id: string, fd: FormData) {
  const arq = fd.get("logo_marca") as File | null;
  if (!arq || !arq.size || arq.size > 4 * 1024 * 1024 || !arq.type.startsWith("image/")) return;
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  const url = await guardarImagem(`marcas/${id}-${Date.now()}.${ext}`, arq);
  if (url) await db().from("marcas").update({ logo_url: url }).eq("id", id);
}

export async function criarMarca(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  const { data: nova } = await db().from("marcas").insert({ cliente_id, ...dadosMarca(fd) }).select("id").single();
  if (nova) await logoDaMarca(nova.id, fd);
  revalidatePath(`/painel/clientes/${cliente_id}`);
}

export async function salvarMarca(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const cliente_id = s(fd, "cliente_id")!;
  await db().from("marcas").update(dadosMarca(fd)).eq("id", id);
  await logoDaMarca(id, fd);
  revalidatePath(`/painel/clientes/${cliente_id}`);
}

export async function apagar(fd: FormData) {
  await requireAdmin();
  const tabela = s(fd, "tabela")!;
  const permitidas = ["marcas", "grade_semanal", "contrato_itens", "compromissos", "servicos", "convites", "valores_editor", "tarefas", "cobrancas"];
  if (!permitidas.includes(tabela)) return;
  if (tabela === "compromissos") {
    const { data: comp } = await db().from("compromissos").select("google_event_id").eq("id", s(fd, "id")).maybeSingle();
    if (comp?.google_event_id) await apagarEvento(comp.google_event_id).catch(() => null);
  }
  await db().from(tabela).delete().eq(tabela === "convites" ? "email" : "id", s(fd, "id"));
  const volta = s(fd, "volta");
  if (tabela === "tarefas") redirect(volta || "/painel/producao");
  if (volta) revalidatePath(volta);
}

export async function criarGrade(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  await db().from("grade_semanal").insert({
    cliente_id,
    marca_id: s(fd, "marca_id"),
    dia_semana: n(fd, "dia_semana"),
    dia_edicao: n(fd, "dia_edicao"),
    formato: s(fd, "formato"),
    redes: s(fd, "redes"),
  });
  revalidatePath(`/painel/clientes/${cliente_id}`);
}

export async function criarItemContrato(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  const servico_id = s(fd, "servico_id");
  let preco = n(fd, "preco");
  let descricao = s(fd, "descricao");
  if (servico_id) {
    const { data: sv } = await db().from("servicos").select("nome,preco").eq("id", servico_id).single();
    if (preco == null) preco = sv?.preco ?? 0;
    if (!descricao) descricao = sv?.nome ?? null;
  }
  await db().from("contrato_itens").insert({ cliente_id, servico_id, descricao, quantidade_mes: n(fd, "quantidade_mes") ?? 1, preco: preco ?? 0 });
  revalidatePath(`/painel/clientes/${cliente_id}`);
}

// Gera as tarefas do mês a partir da grade semanal (sem duplicar)
async function gerarMes(cliente_id: string, mes: string, comPasta: boolean, apartirDe?: string) {
  const { ini, prox, dias } = limitesMes(mes);
  const d = db();
  const { data: grade } = await d.from("grade_semanal").select("*").eq("cliente_id", cliente_id);
  const { data: cli } = await d.from("clientes").select("etapa_inicial").eq("id", cliente_id).single();
  if (!grade?.length) return 0;
  const { data: existentes } = await d
    .from("tarefas")
    .select("data_publicacao,formato,marca_id")
    .eq("cliente_id", cliente_id)
    .gte("data_publicacao", ini)
    .lt("data_publicacao", prox);
  const chave = (dt: string, f: string, m: string | null) => `${dt}|${f}|${m || ""}`;
  const ja = new Set((existentes || []).map((t) => chave(t.data_publicacao, t.formato, t.marca_id)));
  const novas: any[] = [];
  for (let dia = 1; dia <= dias; dia++) {
    const data = `${mes}-${String(dia).padStart(2, "0")}`;
    if (apartirDe && data < apartirDe) continue;
    const ds = new Date(data + "T12:00:00Z").getUTCDay();
    for (const g of grade.filter((x) => x.dia_semana === ds)) {
      if (ja.has(chave(data, g.formato, g.marca_id))) continue;
      // prazo da edição: o dia de editar mais próximo antes da publicação (ou 2 dias antes)
      const prazo = new Date(data + "T12:00:00Z");
      if (g.dia_edicao != null) {
        do prazo.setUTCDate(prazo.getUTCDate() - 1);
        while (prazo.getUTCDay() !== g.dia_edicao);
      } else prazo.setUTCDate(prazo.getUTCDate() - 2);
      novas.push({
        cliente_id,
        marca_id: g.marca_id,
        titulo: `${g.formato} · ${data.slice(8, 10)}/${data.slice(5, 7)}`,
        formato: g.formato,
        redes: g.redes,
        data_publicacao: data,
        prazo: prazo.toISOString().slice(0, 10),
        etapa: cli?.etapa_inicial || "roteiro",
      });
    }
  }
  if (!novas.length) return 0;
  const { data: criadas } = await d.from("tarefas").insert(novas).select("id,cliente_id,titulo,formato,data_publicacao");
  if (comPasta) {
    const cacheMes = new Map<string, string>();
    for (const t of criadas || []) {
      const r = await pastaDaTarefa(t, cacheMes);
      if (!r) break; // Drive não conectado
      await guardarPastas(t.id, r);
    }
  }
  return novas.length;
}

export async function gerarTarefasMes(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  await gerarMes(cliente_id, s(fd, "mes") || mesAtual(), true);
  revalidatePath(`/painel/clientes/${cliente_id}`);
  revalidatePath("/painel/producao");
}

/** Cria as peças de vários meses de uma vez (ex.: o ano de 2027 inteiro) a partir da grade. */
export async function gerarCronograma(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  const de = s(fd, "de")!, ate = s(fd, "ate")!;
  const apartirDe = s(fd, "apartir") || undefined;
  let [a, m] = de.split("-").map(Number);
  let total = 0;
  for (let i = 0; i < 24; i++) {
    const mes = `${a}-${String(m).padStart(2, "0")}`;
    if (mes > ate) break;
    total += await gerarMes(cliente_id, mes, false, apartirDe);
    m++; if (m > 12) { m = 1; a++; }
  }
  revalidatePath("/painel/producao");
  redirect(`/painel/clientes/${cliente_id}?aba=conteudo&gerou=${total}`);
}

/** Apaga as peças ainda não iniciadas de um período (para refazer o cronograma). */
export async function limparCronograma(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  await db().from("tarefas").delete().eq("cliente_id", cliente_id).gte("data_publicacao", `${s(fd, "de")}-01`).lte("data_publicacao", `${s(fd, "ate")}-31`).in("etapa", ["roteiro", "gravacao"]).is("editor_id", null);
  revalidatePath("/painel/producao");
  redirect(`/painel/clientes/${cliente_id}?aba=conteudo`);
}

export async function enviarCapa(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const arq = fd.get("capa") as File | null;
  if (!arq || !arq.size || !arq.type.startsWith("image/") || arq.size > 4 * 1024 * 1024) redirect(`/painel/tarefas/${id}`);
  const d = db();
  const { data: buckets } = await d.storage.listBuckets();
  if (!(buckets || []).some((b) => b.name === "capas")) await d.storage.createBucket("capas", { public: true });
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  const caminho = `${id}-${Date.now()}.${ext}`;
  await d.storage.from("capas").upload(caminho, Buffer.from(await arq.arrayBuffer()), { contentType: arq.type, upsert: true });
  await d.from("tarefas").update({ capa_url: d.storage.from("capas").getPublicUrl(caminho).data.publicUrl }).eq("id", id);
  revalidatePath(`/painel/tarefas/${id}`);
  redirect(`/painel/tarefas/${id}`);
}

/** Nota fiscal: guarda número e link da NF emitida na cobrança. */
export async function salvarNF(fd: FormData) {
  await requireAdmin();
  await db().from("cobrancas").update({ nf_numero: s(fd, "nf_numero"), nf_url: s(fd, "nf_url"), nf_emitida_em: s(fd, "nf_numero") || s(fd, "nf_url") ? new Date().toISOString().slice(0, 10) : null }).eq("id", s(fd, "id"));
  revalidatePath("/painel/financeiro");
  redirect(s(fd, "volta") || "/painel/financeiro?aba=cobrancas");
}

// ---------- Tarefas ----------
/** Grava as duas pastas do post: material (drive_url) e exportação (pasta_exportar, se a coluna existir). */
async function guardarPastas(id: string, r: { material: string; exportar: string | null }) {
  await db().from("tarefas").update({ drive_url: r.material }).eq("id", id);
  if (r.exportar) await db().from("tarefas").update({ pasta_exportar: r.exportar }).eq("id", id);
}

export async function criarTarefa(fd: FormData) {
  const p = await requireAdmin();
  const { data } = await db()
    .from("tarefas")
    .insert({
      cliente_id: s(fd, "cliente_id"),
      marca_id: s(fd, "marca_id"),
      servico_id: s(fd, "servico_id"),
      titulo: s(fd, "titulo"),
      formato: s(fd, "formato"),
      redes: s(fd, "redes"),
      data_publicacao: s(fd, "data_publicacao"),
      prazo: s(fd, "prazo"),
      editor_id: s(fd, "editor_id"),
      briefing: s(fd, "briefing"),
      drive_url: s(fd, "drive_url"),
      extra: fd.get("extra") === "on",
      preco_cliente: n(fd, "preco_cliente"),
    })
    .select("id")
    .single();
  if (data) {
    if (!s(fd, "drive_url")) {
      const r = await pastaDaTarefa({ id: data.id, cliente_id: s(fd, "cliente_id")!, titulo: s(fd, "titulo")!, formato: s(fd, "formato"), data_publicacao: s(fd, "data_publicacao") });
      if (r) await guardarPastas(data.id, r);
    }
    await evento(data.id, p.nome || p.email, "criada");
    await avisarTarefa(data.id, null, s(fd, "editor_id"));
  }
  revalidatePath("/painel/producao");
}

export async function salvarTarefa(fd: FormData) {
  const p = await requireAdmin();
  const id = s(fd, "id")!;
  const d = db();
  const { data: antes } = await d.from("tarefas").select("etapa,editor_id").eq("id", id).single();
  const etapa = s(fd, "etapa");
  await d
    .from("tarefas")
    .update({
      titulo: s(fd, "titulo"),
      marca_id: s(fd, "marca_id"),
      servico_id: s(fd, "servico_id"),
      formato: s(fd, "formato"),
      redes: s(fd, "redes"),
      data_publicacao: s(fd, "data_publicacao"),
      prazo: s(fd, "prazo"),
      editor_id: s(fd, "editor_id"),
      tipo_edicao: s(fd, "tipo_edicao"),
      etapa,
      briefing: s(fd, "briefing"),
      legenda: s(fd, "legenda"),
      drive_url: s(fd, "drive_url"),
      arquivo_url: s(fd, "arquivo_url"),
      extra: fd.get("extra") === "on",
      preco_cliente: n(fd, "preco_cliente"),
    })
    .eq("id", id);
  // Campos do calendário do cliente (separados: se a coluna ainda não existir, o resto salva igual)
  if (fd.has("categoria")) await d.from("tarefas").update({ categoria: s(fd, "categoria"), detalhe: s(fd, "detalhe"), etiqueta: s(fd, "etiqueta") }).eq("id", id);
  if (fd.has("pasta_exportar")) await d.from("tarefas").update({ pasta_exportar: s(fd, "pasta_exportar") }).eq("id", id);
  if (antes && etapa && antes.etapa !== etapa) await evento(id, p.nome || p.email, "etapa", `→ ${etapa}`);
  const ed = s(fd, "editor_id");
  await avisarTarefa(id, antes?.etapa !== etapa ? etapa : null, ed && ed !== antes?.editor_id ? ed : null);
  const nota = s(fd, "nota");
  if (nota) await evento(id, p.nome || p.email, "comentario", nota);
  revalidatePath(`/painel/tarefas/${id}`);
  revalidatePath("/painel/producao");
}

export async function moverTarefa(fd: FormData) {
  const p = await requireAdmin();
  const id = s(fd, "id")!;
  const etapa = s(fd, "etapa")!;
  const upd: any = { etapa };
  // Cliente em período sem aprovação (férias): a Rhema aprova e o post segue direto para agendado.
  if (etapa === "aprovacao") {
    const { data: tt } = await db().from("tarefas").select("data_publicacao,cliente:clientes(aprovacao_interna_ate)").eq("id", id).single();
    const ate = (tt as any)?.cliente?.aprovacao_interna_ate;
    if (ate && tt?.data_publicacao && tt.data_publicacao <= ate) {
      upd.etapa = "agendado";
      upd.aprovado_em = new Date().toISOString();
      upd.aprovado_por = "Rhema (cliente de férias)";
    }
  }
  if (upd.etapa === "publicado" || upd.etapa === "agendado") {
    const { data } = await db().from("tarefas").select("aprovado_em").eq("id", id).single();
    if (!data?.aprovado_em) {
      upd.aprovado_em = new Date().toISOString();
      upd.aprovado_por = "Rhema";
    }
  }
  await db().from("tarefas").update(upd).eq("id", id);
  await evento(id, p.nome || p.email, "etapa", upd.etapa !== etapa ? `→ ${upd.etapa} (aprovado pela Rhema)` : `→ ${etapa}`);
  await avisarTarefa(id, upd.etapa);
  revalidatePath("/painel/producao");
  revalidatePath("/painel");
  revalidatePath(`/painel/tarefas/${id}`);
}

/** Usado pelo quadro de produção ao arrastar um card. */
export async function moverEtapa(id: string, etapa: string) {
  const fd = new FormData();
  fd.set("id", id);
  fd.set("etapa", etapa);
  await moverTarefa(fd);
}

export async function enviarLogo(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const arq = fd.get("logo") as File | null;
  if (!arq || !arq.size) redirect(`/painel/clientes/${id}?aba=acesso`);
  if (arq.size > 4 * 1024 * 1024 || !arq.type.startsWith("image/")) redirect(`/painel/clientes/${id}?erro=logo`);
  const d = db();
  const { data: buckets } = await d.storage.listBuckets();
  if (!(buckets || []).some((b) => b.name === "logos")) await d.storage.createBucket("logos", { public: true });
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  const caminho = `${id}-${Date.now()}.${ext}`;
  const { error } = await d.storage.from("logos").upload(caminho, Buffer.from(await arq.arrayBuffer()), { contentType: arq.type, upsert: true });
  if (error) redirect(`/painel/clientes/${id}?erro=logo`);
  const url = d.storage.from("logos").getPublicUrl(caminho).data.publicUrl;
  await d.from("clientes").update({ logo_url: url }).eq("id", id);
  revalidatePath("/painel", "layout");
  redirect(s(fd, "volta") || `/painel/clientes/${id}?aba=acesso`);
}

async function guardarImagem(caminho: string, arq: File) {
  const d = db();
  const { data: buckets } = await d.storage.listBuckets();
  if (!(buckets || []).some((b) => b.name === "logos")) await d.storage.createBucket("logos", { public: true });
  const { error } = await d.storage.from("logos").upload(caminho, Buffer.from(await arq.arrayBuffer()), { contentType: arq.type, upsert: true });
  return error ? null : d.storage.from("logos").getPublicUrl(caminho).data.publicUrl;
}

export async function enviarLogoRhema(fd: FormData) {
  await requireAdmin();
  const arq = fd.get("logo") as File | null;
  if (!arq || !arq.size || arq.size > 4 * 1024 * 1024 || !arq.type.startsWith("image/")) redirect("/painel/config?erro=logo");
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  await guardarImagem(`rhema/${Date.now()}.${ext}`, arq);
  revalidatePath("/", "layout");
  redirect("/painel/config");
}

export async function removerLogoRhema() {
  await requireAdmin();
  const d = db();
  const { data } = await d.storage.from("logos").list("rhema", { limit: 100 });
  const nomes = (data || []).map((f) => `rhema/${f.name}`);
  if (nomes.length) await d.storage.from("logos").remove(nomes);
  revalidatePath("/", "layout");
  redirect("/painel/config");
}

export async function apagarCliente(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  // Apaga o cliente e tudo dele (tarefas, contratos, cobranças, grade, métricas). Leads ficam, só perdem o vínculo.
  await db().from("clientes").delete().eq("id", id);
  revalidatePath("/painel", "layout");
  redirect("/painel/clientes");
}

export async function removerLogo(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  await db().from("clientes").update({ logo_url: null }).eq("id", id);
  revalidatePath("/painel", "layout");
  redirect(`/painel/clientes/${id}?aba=acesso`);
}

export async function atribuirEditor(fd: FormData) {
  const p = await requireAdmin();
  const id = s(fd, "id")!;
  await db().from("tarefas").update({ editor_id: s(fd, "editor_id") }).eq("id", id);
  await evento(id, p.nome || p.email, "editor", "editor alterado");
  await avisarTarefa(id, null, s(fd, "editor_id"));
  revalidatePath("/painel/producao");
}

// ---------- Agenda ----------
export async function criarCompromisso(fd: FormData) {
  await requireAdmin();
  const data = s(fd, "data");
  const hora = s(fd, "hora") || "09:00";
  const cliente_id = s(fd, "cliente_id");
  await notificar({ cliente: cliente_id }, { titulo: "Novo compromisso na sua agenda", texto: `${s(fd, "titulo")} · ${data?.split("-").reverse().join("/")} às ${hora}`, url: "/app/agenda" });
  const inicioISO = `${data}T${hora}:00-03:00`;
  const durMin = s(fd, "tipo") === "gravacao" ? 120 : 60;
  const fimISO = new Date(new Date(inicioISO).getTime() + durMin * 60000).toISOString();
  const { data: cl } = cliente_id ? await db().from("clientes").select("nome,email").eq("id", cliente_id).single() : { data: null };
  const ev = await criarEvento({ titulo: `Rhema · ${s(fd, "titulo")}${cl ? ` · ${cl.nome}` : ""}`, descricao: s(fd, "observacoes") || "", inicio: inicioISO, fim: fimISO, local: s(fd, "local"), convidados: fd.get("convidar") === "on" && cl?.email ? [cl.email] : [], meet: !s(fd, "local") && !s(fd, "link") && s(fd, "tipo") !== "gravacao" });
  await db().from("compromissos").insert({
    fim: fimISO,
    google_event_id: ev?.id || null,
    cliente_id,
    marca_id: s(fd, "marca_id"),
    tipo: s(fd, "tipo"),
    titulo: s(fd, "titulo"),
    inicio: `${data}T${hora}:00-03:00`,
    local: s(fd, "local"),
    link: s(fd, "link") || ev?.meet || null,
    observacoes: s(fd, "observacoes"),
    preco_cliente: n(fd, "preco_cliente"),
  });
  revalidatePath("/painel/agenda");
  revalidatePath("/painel");
}

export async function marcarRealizado(fd: FormData) {
  await requireAdmin();
  await db().from("compromissos").update({ realizado: s(fd, "valor") === "1" }).eq("id", s(fd, "id"));
  revalidatePath("/painel/agenda");
}

// ---------- Financeiro ----------
export async function gerarCobrancasMes(fd: FormData) {
  await requireAdmin();
  const mes = s(fd, "mes") || mesAtual();
  const d = db();
  const { data: cls } = await d.from("clientes").select("*").in("status", ["ativo", "onboarding"]).eq("tipo", "social").gt("valor_mensal", 0);
  const { data: jaTem } = await d.from("cobrancas").select("cliente_id").eq("tipo", "mensalidade").eq("competencia", `${mes}-01`);
  const linhas = (cls || []).filter((c) => !(jaTem || []).some((j) => j.cliente_id === c.id)).map((c) => ({
    chave: `mensal:${c.id}:${mes}`,
    tipo: "mensalidade",
    cliente_id: c.id,
    competencia: `${mes}-01`,
    descricao: c.plano_nome || "Mensalidade",
    valor: c.valor_mensal,
    vencimento: `${mes}-${String(c.dia_vencimento || 10).padStart(2, "0")}`,
  }));
  if (linhas.length) {
    const { data: novas } = await d.from("cobrancas").upsert(linhas, { onConflict: "chave", ignoreDuplicates: true }).select("cliente_id,valor");
    for (const c of novas || [])
      await notificar({ cliente: c.cliente_id }, { titulo: `Mensalidade de ${nomeMes(mes)} disponível`, texto: `${brl(c.valor)} · o Pix está no app`, url: "/app/financeiro" });
  }
  revalidatePath("/painel/financeiro");
}

export async function cobrarFechamento(fd: FormData) {
  await requireAdmin();
  const mes = s(fd, "mes") || mesAtual();
  await db().from("cobrancas").upsert(
    {
      chave: `fechamento:${s(fd, "cliente_id")}:${mes}`,
      tipo: "fechamento",
      cliente_id: s(fd, "cliente_id"),
      competencia: `${mes}-01`,
      descricao: "Fechamento por demanda",
      valor: n(fd, "valor") ?? 0,
      vencimento: s(fd, "vencimento"),
    },
    { onConflict: "chave" }
  );
  revalidatePath("/painel/financeiro");
}

export async function statusCobranca(fd: FormData) {
  await requireAdmin();
  const pago = s(fd, "status") === "pago";
  await db()
    .from("cobrancas")
    .update({ status: pago ? "pago" : "aberto", pago_em: pago ? new Date().toISOString().slice(0, 10) : null })
    .eq("id", s(fd, "id"));
  revalidatePath("/painel/financeiro");
}

// ---------- Equipe, catálogo, configuração ----------
export async function convidar(fd: FormData) {
  await requireAdmin();
  await db().from("convites").upsert({ email: s(fd, "email")!.toLowerCase(), nome: s(fd, "nome"), papel: s(fd, "papel") || "editor" });
  revalidatePath("/painel/config/equipe");
}

export async function gerarLinkSenha(fd: FormData) {
  await requireAdmin();
  const email = s(fd, "email")!.toLowerCase();
  const nome = s(fd, "nome") || "";
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await db().from("links_senha").insert({ token, email });
  redirect(`/painel/config/equipe?link=${token}&para=${encodeURIComponent(nome || email)}&tel=${encodeURIComponent(s(fd, "whatsapp") || "")}`);
}

export async function salvarPerfil(fd: FormData) {
  const eu = await requireAdmin();
  const id = s(fd, "id")!;
  const upd: any = {
    nome: s(fd, "nome"),
    tipo_pagamento: s(fd, "tipo_pagamento"),
    valor_fixo: n(fd, "valor_fixo") ?? 0,
    funcao: s(fd, "funcao"),
    capacidade_semanal: n(fd, "capacidade_semanal"),
  };
  if (id !== eu.id) {
    upd.papel = s(fd, "papel");
    upd.ativo = fd.get("ativo") === "on";
  }
  await db().from("perfis").update(upd).eq("id", id);
  revalidatePath("/painel/config/equipe");
}

export async function salvarValorEditor(fd: FormData) {
  await requireAdmin();
  await db()
    .from("valores_editor")
    .upsert({ editor_id: s(fd, "editor_id"), formato: s(fd, "formato"), valor: n(fd, "valor") ?? 0 }, { onConflict: "editor_id,formato" });
  revalidatePath("/painel/config/equipe");
}

export async function criarServico(fd: FormData) {
  await requireAdmin();
  await db().from("servicos").insert({ nome: s(fd, "nome"), tipo: s(fd, "tipo"), unidade: s(fd, "unidade"), preco: n(fd, "preco") ?? 0 });
  revalidatePath("/painel/catalogo");
}

export async function salvarConfig(fd: FormData) {
  await requireAdmin();
  await db()
    .from("config")
    .update({ nome_agencia: s(fd, "nome_agencia") || "Rhema", chave_pix: s(fd, "chave_pix"), pix_tipo: s(fd, "pix_tipo") || "cnpj", pix_nome: s(fd, "pix_nome"), pix_cidade: s(fd, "pix_cidade"), whatsapp_agencia: s(fd, "whatsapp_agencia"), meta_clientes: n(fd, "meta_clientes") ?? 30, cnpj: s(fd, "cnpj"), codigo_servico: s(fd, "codigo_servico"), descricao_servico: s(fd, "descricao_servico"), atualizado_em: new Date().toISOString() })
    .eq("id", 1);
  // Metas por ano (campos meta_AAAA). Guardadas em metas_ano; a do próximo ano também fica em meta_anual enquanto a tabela não existir.
  const metas: Record<string, number> = {};
  for (const [k] of fd.entries()) if (/^meta_\d{4}$/.test(k)) { const v = n(fd, k); if (v != null) metas[k.slice(5)] = v; }
  if (Object.keys(metas).length) {
    const { data: atual } = await db().from("config").select("*").eq("id", 1).single();
    const { error } = await db().from("config").update({ metas_ano: { ...(atual?.metas_ano || {}), ...metas } }).eq("id", 1);
    if (error && metas["2027"] != null) await db().from("config").update({ meta_anual: metas["2027"] }).eq("id", 1);
  }
  revalidatePath("/painel/config");
  revalidatePath("/painel/geral");
}

export async function salvarCobrancaDetalhada(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  const mes = s(fd, "mes") || mesAtual();
  const [a, m] = mes.split("-").map(Number);
  const { data: cli } = await db().from("clientes").select("dia_vencimento").eq("id", cliente_id).single();
  const venc = new Date(Date.UTC(a, m, Math.min(cli?.dia_vencimento || 10, 28))).toISOString().slice(0, 10);
  await db().from("cobrancas").upsert({ chave: `fechamento:${cliente_id}:${mes}`, tipo: "fechamento", cliente_id, competencia: `${mes}-01`, descricao: "Cobrança detalhada (diárias + edições)", valor: n(fd, "valor") ?? 0, vencimento: venc }, { onConflict: "chave" });
  revalidatePath("/painel/financeiro");
  redirect(`/painel/financeiro?aba=cobrancas&mes=${mes}`);
}

/** "Paguei": registra a saída do editor no mês e marca os vídeos dele como pagos. */
export async function pagarEditor(fd: FormData) {
  await requireAdmin();
  const editor_id = s(fd, "editor_id")!;
  const mes = s(fd, "mes") || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const d = db();
  const { data: ed } = await d.from("perfis").select("nome,email").eq("id", editor_id).single();
  const valor = n(fd, "valor") ?? 0;
  const [a, m] = mes.split("-").map(Number);
  const fimMes = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  await d.from("despesas").insert({ descricao: `${ed?.nome || ed?.email} · edição de vídeos de ${nomeMes(mes)}`, categoria: "Parceiros/Freelancers", valor, data: hoje < fimMes ? hoje : fimMes, fixa: false, pago: true });
  await d.from("tarefas").update({ editor_pago_em: hoje }).eq("editor_id", editor_id).gte("editado_em", ini).lt("editado_em", prox).is("editor_pago_em", null);
  revalidatePath("/painel/financeiro");
}

export async function salvarValoresEditor(fd: FormData) {
  await requireAdmin();
  const editor_id = s(fd, "editor_id")!;
  const d = db();
  for (const tipo of ["padrao", "podcast", "corte"]) {
    const v = n(fd, `v_${tipo}`);
    if (v == null) continue;
    await d.from("valores_editor").upsert({ editor_id, formato: tipo, valor: v }, { onConflict: "editor_id,formato" });
  }
  revalidatePath("/painel/config/equipe");
}

export async function salvarEditorPadrao(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const editor = s(fd, "editor_padrao_id");
  const d = db();
  await d.from("clientes").update({ editor_padrao_id: editor }).eq("id", id);
  if (editor && fd.get("aplicar") === "on") await d.from("tarefas").update({ editor_id: editor }).eq("cliente_id", id).is("editado_em", null).in("etapa", ["roteiro", "gravacao", "edicao"]);
  revalidatePath(`/painel/clientes/${id}`);
  redirect(`/painel/clientes/${id}?aba=conteudo`);
}

/** Atribui (ou tira) o editor das peças marcadas. */
export async function atribuirEditorLote(fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("ids").map(String).filter(Boolean);
  const editor = s(fd, "editor_id");
  if (ids.length && editor) {
    await db().from("tarefas").update({ editor_id: editor === "nenhum" ? null : editor }).in("id", ids);
    if (editor !== "nenhum") for (const id of ids) await avisarTarefa(id, null, editor).catch(() => null);
  }
  revalidatePath("/painel/producao");
  revalidatePath("/editor");
  redirect(s(fd, "volta") || "/painel/producao?ver=editores");
}

export async function enviarPixImagem(fd: FormData) {
  await requireAdmin();
  const arq = fd.get("pix") as File | null;
  if (!arq || !arq.size || arq.size > 4 * 1024 * 1024 || !arq.type.startsWith("image/")) redirect("/painel/config?erro=pix");
  const d = db();
  const { data } = await d.storage.from("logos").list("pix", { limit: 100 });
  const antigos = (data || []).filter((f) => f.name && !f.name.startsWith(".")).map((f) => `pix/${f.name}`);
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  const url = await guardarImagem(`pix/${Date.now()}.${ext}`, arq);
  if (url && antigos.length) await d.storage.from("logos").remove(antigos);
  revalidatePath("/app/financeiro");
  redirect("/painel/config");
}

export async function removerPixImagem() {
  await requireAdmin();
  const d = db();
  const { data } = await d.storage.from("logos").list("pix", { limit: 100 });
  const nomes = (data || []).filter((f) => f.name && !f.name.startsWith(".")).map((f) => `pix/${f.name}`);
  if (nomes.length) await d.storage.from("logos").remove(nomes);
  revalidatePath("/app/financeiro");
  redirect("/painel/config");
}


// ---------- Cronograma do cliente (montado post por post) ----------
const linkOk = (v: string | null) => !v || /^https?:\/\//.test(v);

/** Salva um post do cronograma: data, formato, tema, textos do calendário e as pastas do Drive. */
export async function salvarPostCronograma(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const cliente = s(fd, "cliente_id")!;
  const mes = s(fd, "mes") || "";
  const material = s(fd, "drive_url"), exportar = s(fd, "pasta_exportar");
  if (!linkOk(material) || !linkOk(exportar)) redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${mes}&erro=link#p-${id}`);
  const d = db();
  await d.from("tarefas").update({
    data_publicacao: s(fd, "data_publicacao"),
    formato: s(fd, "formato"),
    titulo: s(fd, "titulo") || `${s(fd, "formato") || "Post"} · ${(s(fd, "data_publicacao") || "").slice(8, 10)}/${(s(fd, "data_publicacao") || "").slice(5, 7)}`,
    marca_id: s(fd, "marca_id") ?? undefined,
    briefing: s(fd, "briefing"),
    drive_url: material,
  }).eq("id", id);
  await d.from("tarefas").update({ categoria: s(fd, "categoria"), detalhe: s(fd, "detalhe"), etiqueta: s(fd, "etiqueta") }).eq("id", id);
  await d.from("tarefas").update({ pasta_exportar: exportar }).eq("id", id);
  revalidatePath(`/painel/clientes/${cliente}`);
  revalidatePath("/painel/producao");
  redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${mes}&salvo=${id}#p-${id}`);
}

/** Novo post avulso no cronograma do cliente. */
export async function criarPostCronograma(fd: FormData) {
  const p = await requireAdmin();
  const cliente = s(fd, "cliente_id")!;
  const dataPub = s(fd, "data_publicacao")!;
  const formato = s(fd, "formato") || "Post";
  const d = db();
  const { data: cli } = await d.from("clientes").select("etapa_inicial").eq("id", cliente).single();
  const prazo = new Date(dataPub + "T12:00:00Z"); prazo.setUTCDate(prazo.getUTCDate() - 2);
  const titulo = s(fd, "titulo") || `${formato} · ${dataPub.slice(8, 10)}/${dataPub.slice(5, 7)}`;
  const { data } = await d.from("tarefas").insert({ cliente_id: cliente, marca_id: s(fd, "marca_id"), titulo, formato, data_publicacao: dataPub, prazo: prazo.toISOString().slice(0, 10), etapa: cli?.etapa_inicial || "roteiro" }).select("id").single();
  if (data) {
    await evento(data.id, p.nome || p.email, "criada");
    const r = await pastaDaTarefa({ id: data.id, cliente_id: cliente, titulo, formato, data_publicacao: dataPub });
    if (r) await guardarPastas(data.id, r);
    await avisarTarefa(data.id, null, null);
  }
  revalidatePath(`/painel/clientes/${cliente}`);
  redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${dataPub.slice(0, 7)}${data ? `#p-${data.id}` : ""}`);
}

/** Cria no Drive (conta da Rhema) as pastas do post: Material para editar e Exportar aqui. */
export async function criarPastasPost(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const cliente = s(fd, "cliente_id")!;
  const mes = s(fd, "mes") || "";
  const { data: t } = await db().from("tarefas").select("id,cliente_id,titulo,formato,data_publicacao").eq("id", id).single();
  const r = t ? await pastaDaTarefa(t) : null;
  if (r) await guardarPastas(id, r);
  revalidatePath(`/painel/clientes/${cliente}`);
  redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${mes}${r ? `&pastas=${id}` : "&erro=drive"}#p-${id}`);
}

/** Gera os posts da grade semanal para um mês e já cria as pastas no Drive (se estiver conectado). */
export async function gerarMesCronograma(fd: FormData) {
  await requireAdmin();
  const cliente = s(fd, "cliente_id")!;
  const mes = s(fd, "mes") || mesAtual();
  const n = await gerarMes(cliente, mes, true);
  revalidatePath("/painel/producao");
  redirect(`/painel/clientes/${cliente}?aba=cronograma&mes=${mes}&gerou=${n}`);
}

/** Foto de uma pessoa da equipe. */
export async function enviarFotoEquipe(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const arq = fd.get("logo") as File | null;
  if (!arq || !arq.size || arq.size > 4 * 1024 * 1024 || !arq.type.startsWith("image/")) redirect("/painel/config/equipe?erro=foto");
  const ext = (arq.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");
  const url = await guardarImagem(`equipe/${id}-${Date.now()}.${ext}`, arq);
  if (url) await db().from("perfis").update({ foto_url: url }).eq("id", id);
  revalidatePath("/", "layout");
  redirect(`/painel/config/equipe#p-${id}`);
}
