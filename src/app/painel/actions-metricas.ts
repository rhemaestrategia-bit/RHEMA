"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { CAMPOS } from "@/lib/metricas";

const lerNum = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const limpo = t.replace(/[R$\s]/g, "");
  const n = Number(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo.replace(/\.(?=\d{3}(\D|$))/g, ""));
  return isFinite(n) ? n : null;
};

export async function salvarMetricas(fd: FormData) {
  await requireAdmin();
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const linha: Record<string, any> = { cliente_id, competencia: `${mes}-01`, destaque: String(fd.get("destaque") || "").trim() || null, atualizado_em: new Date().toISOString() };
  for (const grupo of Object.values(CAMPOS)) for (const [k] of grupo) linha[k] = lerNum(fd.get(k));
  await db().from("metricas").upsert(linha, { onConflict: "cliente_id,competencia" });
  revalidatePath("/painel/metricas");
  redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}`);
}

/** Vendas fechadas pelo tráfego no mês (lançadas pela agência). */
export async function salvarFechados(fd: FormData) {
  await requireAdmin();
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const d = db();
  const dados = { vendas: lerNum(fd.get("vendas")), faturamento_cliente: lerNum(fd.get("faturamento_cliente")), atualizado_em: new Date().toISOString() };
  const { data: existe } = await d.from("metricas").select("id").eq("cliente_id", cliente_id).eq("competencia", `${mes}-01`).maybeSingle();
  if (existe) await d.from("metricas").update(dados).eq("id", existe.id);
  else await d.from("metricas").insert({ cliente_id, competencia: `${mes}-01`, ...dados });
  revalidatePath("/painel/metricas");
  redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}#anuncios`);
}

// ---------- Importar CSV exportado do Instagram / Meta Business Suite ----------
const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, "");
  const primeira = t.split(/\r?\n/)[0] || "";
  const sep = (primeira.match(/;/g) || []).length > (primeira.match(/,/g) || []).length ? ";" : (primeira.match(/\t/g) || []).length > 2 ? "\t" : ",";
  const linhas: string[][] = [];
  let campo = "", linha: string[] = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

const COLUNAS: [string, string[]][] = [
  ["id", ["identificacao do post", "id do post", "post id", "media id", "identificacao"]],
  ["data", ["horario de publicacao", "data de publicacao", "publish time", "data", "date"]],
  ["tipo", ["tipo de post", "post type", "tipo"]],
  ["link", ["link permanente", "permalink", "link"]],
  ["views", ["visualizacoes", "views", "impressoes", "impressions"]],
  ["alcance", ["alcance", "reach"]],
  ["respostas", ["respostas", "replies"]],
  ["compart", ["compartilhamentos", "shares"]],
  ["avancos", ["toques para avancar", "taps forward", "avancos"]],
  ["voltas", ["toques para voltar", "taps back", "voltas"]],
  ["saidas", ["saidas", "exits", "toques para sair"]],
  ["proximo", ["deslizar para o proximo", "proximo story", "swipe forward", "next story"]],
  ["visitas_perfil", ["visitas ao perfil", "profile visits"]],
  ["seguidores_ganhos", ["seguimentos", "novos seguidores", "follows"]],
  ["cliques_link", ["cliques no link", "toques no link", "link clicks", "sticker taps"]],
  ["interacoes", ["interacoes", "interactions"]],
];

function lerData(v: string): string | null {
  const t = v.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return new Date(t.length <= 10 ? `${t}T12:00:00-03:00` : t).toISOString();
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  let [, x, y, a, h = "12", mi = "00"] = m;
  let dia = Number(x), mes = Number(y);
  if (mes > 12 || (dia <= 12 && mes <= 12 && /[ap]m/i.test(t))) [dia, mes] = [mes, dia]; // formato americano
  const ano = a.length === 2 ? `20${a}` : a;
  let hora = Number(h);
  if (/pm/i.test(t) && hora < 12) hora += 12;
  if (/am/i.test(t) && hora === 12) hora = 0;
  return new Date(`${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}T${String(hora).padStart(2, "0")}:${mi}:00-03:00`).toISOString();
}

export async function importarCsvInstagram(fd: FormData) {
  await requireAdmin();
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const formatoData = String(fd.get("formato_data") || "auto");
  const arq = fd.get("arquivo") as File | null;
  const texto = arq && arq.size ? await arq.text() : String(fd.get("texto") || "");
  const volta = (q: string) => redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}&${q}#stories`);
  if (!texto.trim()) volta("csv=vazio");
  const linhas = lerCsv(texto);
  const cab = (linhas.shift() || []).map(semAcento);
  const idx: Record<string, number> = {};
  for (const [chave, nomes] of COLUNAS) {
    const i = cab.findIndex((h) => nomes.some((n) => h === n || h.startsWith(n)));
    if (i >= 0 && !Object.values(idx).includes(i)) idx[chave] = i;
  }
  if (idx.data == null || (idx.views == null && idx.alcance == null)) volta("csv=colunas");
  const num = (l: string[], k: string) => (idx[k] == null ? null : Number(String(l[idx[k]] || "").replace(/\./g, "").replace(",", ".")) || 0);
  const d = db();
  let stories = 0, ignorados = 0;
  for (const l of linhas) {
    const tipo = idx.tipo != null ? semAcento(l[idx.tipo] || "") : "story";
    if (tipo && !tipo.includes("stor")) { ignorados++; continue; }
    let data = lerData(l[idx.data] || "");
    if (data && formatoData === "dmy") {
      const m = (l[idx.data] || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\D+(\d{1,2}):(\d{2}))?/);
      if (m) data = new Date(`${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}T${(m[4] || "12").padStart(2, "0")}:${m[5] || "00"}:00-03:00`).toISOString();
    }
    if (!data) { ignorados++; continue; }
    const id = (idx.id != null && (l[idx.id] || "").trim()) || `csv-${cliente_id.slice(0, 8)}-${data}`;
    const linha: Record<string, any> = { id, cliente_id, publicado_em: data, tipo: "Story", link: idx.link != null ? l[idx.link] || null : null, atualizado_em: new Date().toISOString() };
    for (const k of ["views", "alcance", "respostas", "compart", "avancos", "voltas", "saidas", "proximo", "visitas_perfil", "seguidores_ganhos", "cliques_link", "interacoes"]) {
      const v = num(l, k);
      if (v != null) linha[k] = v;
    }
    await d.from("stories_ig").upsert(linha, { onConflict: "id" });
    stories++;
  }
  revalidatePath("/painel/metricas");
  volta(`csv=ok&importados=${stories}&ignorados=${ignorados}`);
}

/** Cola o texto do relatório do Instagram e preenche o mês. */
export async function importarRelatorioTexto(fd: FormData) {
  await requireAdmin();
  const { lerRelatorioInstagram } = await import("@/lib/relatorio-ig");
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const { dados, achados } = lerRelatorioInstagram(String(fd.get("texto") || ""));
  if (!achados) redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}&rel=nada`);
  const linha: Record<string, any> = { atualizado_em: new Date().toISOString(), relatorio_ig: dados };
  if (dados.visualizacoes != null) linha.visualizacoes = dados.visualizacoes;
  if (dados.visualizadores != null) linha.alcance = dados.visualizadores;
  if (dados.interacoes != null) linha.interacoes = dados.interacoes;
  if (dados.cliques_bio != null) linha.cliques_bio = dados.cliques_bio;
  if (dados.visitas_perfil != null) linha.visitas_perfil = dados.visitas_perfil;
  if (dados.seguidores != null) linha.seguidores_ig = dados.seguidores;
  if (dados.novos != null) linha.novos_seguidores = dados.novos;
  if (dados.deixaram != null) linha.deixaram_seguir = dados.deixaram;
  const d = db();
  const { data: existe } = await d.from("metricas").select("id").eq("cliente_id", cliente_id).eq("competencia", `${mes}-01`).maybeSingle();
  if (existe) await d.from("metricas").update(linha).eq("id", existe.id);
  else await d.from("metricas").insert({ cliente_id, competencia: `${mes}-01`, ...linha });
  revalidatePath("/painel/metricas");
  redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}&rel=ok&achados=${achados}#publico`);
}

export async function adicionarVideosTiktok(fd: FormData) {
  await requireAdmin();
  const { guardarVideo } = await import("@/lib/tiktok");
  const clienteId = String(fd.get("cliente_id"));
  const volta = String(fd.get("volta") || "/painel/metricas");
  const links = String(fd.get("links") || "").split(/[\s,]+/).filter((l) => /tiktok\.com/.test(l));
  let ok = 0, falha = 0;
  for (const l of links.slice(0, 40)) { (await guardarVideo(clienteId, l).catch(() => null)) ? ok++ : falha++; }
  revalidatePath("/painel/metricas");
  redirect(`${volta}${volta.includes("?") ? "&" : "?"}tt=${ok}&ttf=${falha}#tiktok`);
}

export async function atualizarTiktok(fd: FormData) {
  await requireAdmin();
  const { sincronizarTiktok } = await import("@/lib/tiktok");
  await sincronizarTiktok();
  revalidatePath("/painel/metricas");
  redirect(`${String(fd.get("volta") || "/painel/metricas")}#tiktok`);
}

export async function apagarVideoTiktok(fd: FormData) {
  await requireAdmin();
  await db().from("tiktok_videos").delete().eq("id", String(fd.get("id")));
  revalidatePath("/painel/metricas");
}
