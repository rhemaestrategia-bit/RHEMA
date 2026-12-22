import "server-only";
import { db } from "@/lib/db";
import { graph, tokenMeta } from "@/lib/meta";
import { notificar } from "@/lib/notify";
import { apagarR2 } from "@/lib/r2";

const V = "v21.0";
type Midia = { url: string; caminho: string; video: boolean; capa?: boolean };

async function post(caminho: string, params: Record<string, string>, token: string) {
  const r = await fetch(`https://graph.facebook.com/${V}/${caminho}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...params, access_token: token }), cache: "no-store" });
  const j = await r.json();
  if (j.error) throw new Error(j.error.error_user_msg || j.error.message || "Erro do Instagram");
  return j;
}

async function criarContainer(igId: string, p: any, token: string): Promise<string> {
  const todas: Midia[] = p.midias || [];
  const capa = todas.find((m) => m.capa);
  const midias = todas.filter((m) => !m.capa);
  if (!midias.length) throw new Error("Nenhum arquivo enviado");
  const legenda = p.legenda || "";
  if (p.tipo === "reels") return (await post(`${igId}/media`, { media_type: "REELS", video_url: midias[0].url, caption: legenda, share_to_feed: "true", ...(capa ? { cover_url: capa.url } : {}) }, token)).id;
  if (p.tipo === "story") return (await post(`${igId}/media`, midias[0].video ? { media_type: "STORIES", video_url: midias[0].url } : { media_type: "STORIES", image_url: midias[0].url }, token)).id;
  if (p.tipo === "foto") return (await post(`${igId}/media`, { image_url: midias[0].url, caption: legenda }, token)).id;
  // carrossel
  const filhos: string[] = [];
  for (const m of midias.slice(0, 10)) {
    filhos.push((await post(`${igId}/media`, m.video ? { media_type: "VIDEO", video_url: m.url, is_carousel_item: "true" } : { image_url: m.url, is_carousel_item: "true" }, token)).id);
  }
  return (await post(`${igId}/media`, { media_type: "CAROUSEL", children: filhos.join(","), caption: legenda }, token)).id;
}

/** Roda a cada 5 minutos: publica o que chegou na hora e acompanha vídeos em processamento. */
export async function publicarPendentes() {
  const d = db();
  const token = await tokenMeta();
  if (!token) return { ok: false, motivo: "Meta não conectado" };
  const agora = new Date().toISOString();
  const { data: fila } = await d.from("publicacoes").select("*, cliente:clientes(nome,instagram_id)").in("status", ["agendado", "processando"]).lte("agendado_para", agora).order("agendado_para").limit(10);
  const resultado: string[] = [];
  for (const p of fila || []) {
    const igId = p.cliente?.instagram_id;
    try {
      if (!igId) throw new Error("Cliente sem Instagram ligado em Configurações → Meta");
      let container = p.container_id;
      if (!container) {
        container = await criarContainer(igId, p, token);
        await d.from("publicacoes").update({ container_id: container, status: "processando", tentativas: p.tentativas + 1 }).eq("id", p.id);
      }
      const st = await graph(container, { fields: "status_code,status" }, token);
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(`O Instagram recusou o arquivo (${st.status || st.status_code}). Confira formato e tamanho.`);
      if (st.status_code && st.status_code !== "FINISHED") { resultado.push(`${p.id}: processando`); continue; }
      const pub = await post(`${igId}/media_publish`, { creation_id: container }, token);
      let permalink: string | null = null;
      try { permalink = (await graph(pub.id, { fields: "permalink" }, token)).permalink || null; } catch { /* sem link */ }
      await d.from("publicacoes").update({ status: "publicado", ig_media_id: pub.id, permalink, publicado_em: new Date().toISOString(), erro: null }).eq("id", p.id);
      if (p.tarefa_id && p.tipo !== "story") await d.from("tarefas").update({ etapa: "publicado" }).eq("id", p.tarefa_id);
      await notificar({ admins: true, cliente: p.cliente_id }, { titulo: "Post publicado ✅", texto: `${p.cliente?.nome}: ${p.tipo} no Instagram`, url: permalink || "/painel/producao/programados" });
      resultado.push(`${p.id}: publicado`);
    } catch (e: any) {
      const tentativas = (p.tentativas || 0) + 1;
      const desiste = tentativas >= 3 || /recusou|sem Instagram|Nenhum arquivo/.test(e.message);
      await d.from("publicacoes").update({ status: desiste ? "erro" : p.status, erro: e.message, tentativas, ...(desiste ? {} : { container_id: null }) }).eq("id", p.id);
      if (desiste) await notificar({ admins: true }, { titulo: "Post não publicado ⚠️", texto: `${p.cliente?.nome}: ${e.message}`, url: "/painel/producao/programados" });
      resultado.push(`${p.id}: erro ${e.message}`);
    }
  }
  // Limpa arquivos de posts publicados há mais de 3 dias (o armazenamento grátis é pequeno)
  const { data: velhos } = await d.from("publicacoes").select("id,midias").eq("status", "publicado").lt("publicado_em", new Date(Date.now() - 3 * 864e5).toISOString()).neq("midias", "[]").limit(20);
  for (const v of velhos || []) {
    const caminhos: string[] = (v.midias || []).map((m: Midia) => m.caminho).filter(Boolean);
    const r2 = caminhos.filter((c) => c.startsWith("r2:")).map((c) => c.slice(3)), sb = caminhos.filter((c) => !c.startsWith("r2:"));
    if (sb.length) await d.storage.from("publicar").remove(sb);
    if (r2.length) await apagarR2(r2);
    await d.from("publicacoes").update({ midias: [] }).eq("id", v.id);
  }
  return { ok: true, resultado };
}
