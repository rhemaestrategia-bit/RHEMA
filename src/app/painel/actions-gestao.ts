"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { notificar } from "@/lib/notify";

const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  const t = v == null ? "" : String(v).trim();
  return t === "" ? null : t;
};
const n = (fd: FormData, k: string) => {
  const v = s(fd, k);
  if (v == null) return null;
  const num = v.includes(",") ? Number(v.replace(/\./g, "").replace(",", ".")) : Number(v);
  return Number.isFinite(num) ? num : 0;
};

// ---------- Contratos ----------
export async function salvarContrato(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const cliente_id = s(fd, "cliente_id")!;
  const dados = {
    cliente_id,
    titulo: s(fd, "titulo") || "Contrato",
    valor: n(fd, "valor") ?? 0,
    forma_pagamento: s(fd, "forma_pagamento"),
    inicio: s(fd, "inicio"),
    fim: s(fd, "fim"),
    status: s(fd, "status") || "ativo",
    drive_url: s(fd, "drive_url"),
  };
  if (fd.has("entregaveis_texto")) (dados as any).entregaveis_texto = String(fd.get("entregaveis_texto") || "").trim() || null;
  // Combinados que o cliente aceita no app: mudou o texto → pede novo aceite (se marcado ou se ainda não tinha aceite)
  const comb = String(fd.get("combinados") ?? "").trim();
  if (fd.has("combinados")) {
    const { data: antes } = id ? await db().from("contratos").select("combinados,aceito_em").eq("id", id).maybeSingle() : { data: null as any };
    (dados as any).combinados = comb || null;
    const mudou = (antes?.combinados || "").trim() !== comb;
    if (comb && mudou && (!antes?.aceito_em || fd.get("novo_aceite"))) (dados as any).combinados_em = new Date().toISOString();
  }
  const { error } = id ? await db().from("contratos").update(dados).eq("id", id) : await db().from("contratos").insert(dados);
  if (error) throw new Error(`Não foi possível salvar o contrato: ${error.message}`);
  // contrato encerrado não precisa mais de decisão de renovação
  if (id && ["concluido", "cancelado"].includes(dados.status)) await db().from("contratos").update({ renovacao: "finalizar" }).eq("id", id);
  revalidatePath(`/painel/clientes/${cliente_id}`);
  revalidatePath("/painel/geral");
  redirect(`/painel/clientes/${cliente_id}?aba=contratos`);
}

export async function decidirRenovacao(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id")!;
  const decisao = s(fd, "renovacao");
  const upd: any = { renovacao: decisao };
  if (decisao === "finalizar") upd.status = "concluido";
  await db().from("contratos").update(upd).eq("id", id);
  revalidatePath("/painel");
  revalidatePath("/painel/geral");
}

export async function salvarEntregavel(fd: FormData) {
  await requireAdmin();
  const cliente_id = s(fd, "cliente_id")!;
  const id = s(fd, "id");
  const dados = { contrato_id: s(fd, "contrato_id")!, formato: s(fd, "formato") || "Vídeo", quantidade: n(fd, "quantidade") ?? 0, entregues_antes: n(fd, "entregues_antes") ?? 0 };
  if (id) await db().from("contrato_entregaveis").update(dados).eq("id", id);
  else await db().from("contrato_entregaveis").insert(dados);
  revalidatePath(`/painel/clientes/${cliente_id}`);
}

export async function apagarGestao(fd: FormData) {
  await requireAdmin();
  const tabela = s(fd, "tabela")!;
  if (!["contratos", "contrato_entregaveis", "leads", "despesas", "caixinha_movimentos"].includes(tabela)) return;
  await db().from(tabela).delete().eq("id", s(fd, "id"));
  const volta = s(fd, "volta");
  if (volta) revalidatePath(volta);
  if (s(fd, "ir")) redirect(s(fd, "ir")!);
}

export async function moverLeadEtapa(id: string, etapa: string) {
  const fd = new FormData();
  fd.set("id", id);
  fd.set("etapa", etapa);
  await moverLead(fd);
}

// ---------- CRM ----------
export async function salvarLead(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const dados = {
    nome: s(fd, "nome") || "Sem nome",
    empresa: s(fd, "empresa"),
    telefone: s(fd, "telefone"),
    email: s(fd, "email"),
    origem: s(fd, "origem"),
    modalidade: s(fd, "modalidade") || "recorrente",
    valor: n(fd, "valor") ?? 0,
    etapa: s(fd, "etapa") || "novo",
    vendedor: s(fd, "vendedor"),
    proximo_contato: s(fd, "proximo_contato"),
    observacoes: s(fd, "observacoes"),
    atualizado_em: new Date().toISOString(),
  };
  if (id) await db().from("leads").update(dados).eq("id", id);
  else await db().from("leads").insert(dados);
  revalidatePath("/painel/crm");
  if (s(fd, "volta")) redirect(s(fd, "volta")!);
}

export async function moverLead(fd: FormData) {
  await requireAdmin();
  const etapa = s(fd, "etapa");
  await db().from("leads").update({ etapa, atualizado_em: new Date().toISOString() }).eq("id", s(fd, "id"));
  if (etapa === "ganho") await notificar({ admins: true }, { titulo: "🎉 Lead ganho!", texto: "Converta em cliente no CRM", url: "/painel/crm" });
  revalidatePath("/painel/crm");
}

export async function registrarContato(fd: FormData) {
  await requireAdmin();
  await db().from("leads").update({ atualizado_em: new Date().toISOString() }).eq("id", s(fd, "id"));
  revalidatePath("/painel/crm");
  revalidatePath("/painel");
  revalidatePath("/painel/geral");
}

export async function converterLead(fd: FormData) {
  await requireAdmin();
  const d = db();
  const { data: l } = await d.from("leads").select("*").eq("id", s(fd, "id")).single();
  if (!l) return;
  if (l.cliente_id) redirect(`/painel/clientes/${l.cliente_id}`);
  const nome = l.empresa || l.nome;
  const { data: c } = await d
    .from("clientes")
    .insert({ nome, contato_nome: l.nome, whatsapp: l.telefone, email: l.email, modalidade: l.modalidade, valor_mensal: l.modalidade === "recorrente" ? l.valor : 0, status: "onboarding" })
    .select("id")
    .single();
  await d.from("marcas").insert({ cliente_id: c!.id, nome });
  await d.from("leads").update({ cliente_id: c!.id, etapa: "ganho", atualizado_em: new Date().toISOString() }).eq("id", l.id);
  redirect(`/painel/clientes/${c!.id}`);
}

// ---------- Financeiro: saídas e caixinhas ----------
export async function salvarDespesa(fd: FormData) {
  await requireAdmin();
  await db().from("despesas").insert({
    descricao: s(fd, "descricao") || "Despesa",
    categoria: s(fd, "categoria") || "Outros",
    valor: n(fd, "valor") ?? 0,
    data: s(fd, "data") || new Date().toISOString().slice(0, 10),
    fixa: fd.get("fixa") === "on",
    pago: fd.get("pago") !== "off",
  });
  revalidatePath("/painel/financeiro");
}

export async function repetirFixas(fd: FormData) {
  await requireAdmin();
  const mes = s(fd, "mes")!; // AAAA-MM: copia as fixas do mês anterior para este
  const [y, m] = mes.split("-").map(Number);
  const ant = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const d = db();
  const { data: fixas } = await d.from("despesas").select("*").eq("fixa", true).gte("data", `${ant}-01`).lt("data", `${mes}-01`);
  const { data: ja } = await d.from("despesas").select("descricao").eq("fixa", true).gte("data", `${mes}-01`).lt("data", new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10));
  const nomes = new Set((ja || []).map((x) => x.descricao));
  const novas = (fixas || []).filter((f) => !nomes.has(f.descricao)).map((f) => ({ descricao: f.descricao, categoria: f.categoria, valor: f.valor, fixa: true, pago: false, data: `${mes}-${f.data.slice(8, 10)}` }));
  if (novas.length) await d.from("despesas").insert(novas);
  revalidatePath("/painel/financeiro");
}

export async function pagarDespesa(fd: FormData) {
  await requireAdmin();
  await db().from("despesas").update({ pago: s(fd, "pago") === "1" }).eq("id", s(fd, "id"));
  revalidatePath("/painel/financeiro");
}

export async function movimentarCaixinha(fd: FormData) {
  await requireAdmin();
  const valor = n(fd, "valor") ?? 0;
  const sinal = s(fd, "tipo") === "usar" ? -1 : 1;
  await db().from("caixinha_movimentos").insert({ caixinha_id: s(fd, "caixinha_id"), valor: sinal * Math.abs(valor), descricao: s(fd, "descricao") });
  revalidatePath("/painel/financeiro");
}

export async function salvarGrupoWhatsapp(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const link = String(fd.get("grupo_whatsapp") || "").trim();
  if (link && !/^https:\/\/(chat\.whatsapp\.com|wa\.me)\//.test(link)) throw new Error("Use o link de convite do grupo (https://chat.whatsapp.com/...)");
  await db().from("clientes").update({ grupo_whatsapp: link || null }).eq("id", id);
  revalidatePath(`/painel/clientes/${id}`);
  redirect(`/painel/clientes/${id}?aba=acesso`);
}

export async function salvarAprovacaoInterna(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const ate = String(fd.get("aprovacao_interna_ate") || "").trim();
  await db().from("clientes").update({ aprovacao_interna_ate: ate || null }).eq("id", id);
  revalidatePath(`/painel/clientes/${id}`);
  redirect(`/painel/clientes/${id}?aba=acesso`);
}
