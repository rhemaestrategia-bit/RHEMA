import "server-only";
import { db } from "@/lib/db";

export const META_APP_ID = process.env.META_APP_ID || "1150188607822437";
export const META_CONFIG_ID = process.env.META_CONFIG_ID || "1155167620662162";
const V = "v21.0";

export async function tokenMeta(): Promise<string | null> {
  const { data } = await db().from("config").select("meta_token").eq("id", 1).single();
  return data?.meta_token || null;
}

export async function graph(caminho: string, params: Record<string, string> = {}, token?: string | null) {
  const t = token ?? (await tokenMeta());
  if (!t) throw new Error("Meta não conectado");
  const u = new URL(`https://graph.facebook.com/${V}/${caminho.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", t);
  const r = await fetch(u, { cache: "no-store" });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || "Erro do Meta");
  return j;
}

async function todas(caminho: string, params: Record<string, string>) {
  const out: any[] = [];
  let j = await graph(caminho, { limit: "100", ...params });
  out.push(...(j.data || []));
  for (let i = 0; i < 10 && j.paging?.next; i++) {
    j = await (await fetch(j.paging.next, { cache: "no-store" })).json();
    out.push(...(j.data || []));
  }
  return out;
}

export async function contasDeAnuncio() {
  return todas("me/adaccounts", { fields: "name,account_id,account_status,currency" });
}

export async function paginas() {
  return todas("me/accounts", { fields: "name,id,instagram_business_account{id,username}" });
}

const somaAcao = (acoes: any[] | undefined, tipos: string[]) =>
  (acoes || []).filter((a) => tipos.includes(a.action_type)).reduce((s, a) => s + Number(a.value || 0), 0);

/** Números de anúncio de uma conta num mês (AAAA-MM). */
export async function insightsDoMes(contaId: string, mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  const j = await graph(`act_${contaId.replace(/^act_/, "")}/insights`, {
    fields: "spend,reach,impressions,inline_link_clicks,actions",
    time_range: JSON.stringify({ since: `${mes}-01`, until: fim < hoje ? fim : hoje }),
    level: "account",
  });
  const d = j.data?.[0];
  if (!d) return null;
  return {
    meta_investimento: Number(d.spend || 0),
    meta_alcance: Number(d.reach || 0),
    meta_cliques: Number(d.inline_link_clicks || 0),
    meta_leads: somaAcao(d.actions, ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"]) || somaAcao(d.actions, ["leadgen_grouped"]),
    meta_conversas: somaAcao(d.actions, ["onsite_conversion.messaging_conversation_started_7d"]),
  };
}

/** Atualiza as métricas de anúncio de todos os clientes ligados a uma conta do Meta. */
export async function sincronizarMes(mes: string) {
  const d = db();
  const { data: cls } = await d.from("clientes").select("id,nome,meta_ad_account,instagram_id").or("meta_ad_account.not.is.null,instagram_id.not.is.null");
  const resultado: { cliente: string; ok: boolean; erro?: string }[] = [];
  for (const c of cls || []) {
    try {
      const ins = c.meta_ad_account ? await insightsDoMes(c.meta_ad_account, mes) : null;
      const linha: Record<string, any> = { cliente_id: c.id, competencia: `${mes}-01`, atualizado_em: new Date().toISOString(), ...(c.meta_ad_account ? ins || { meta_investimento: 0 } : {}) };
      if (c.instagram_id) {
        try { Object.assign(linha, await instagramDoMes(c.instagram_id, mes)); } catch { /* sem permissão de Instagram ainda */ }
        if (mes === new Date().toISOString().slice(0, 7)) { try { await capturarStories(c.id, c.instagram_id); } catch { /* sem stories */ } }
      }
      const { data: existe } = await d.from("metricas").select("id").eq("cliente_id", c.id).eq("competencia", `${mes}-01`).maybeSingle();
      if (existe) await d.from("metricas").update(linha).eq("id", existe.id);
      else await d.from("metricas").insert(linha);
      resultado.push({ cliente: c.nome, ok: true });
    } catch (e: any) {
      resultado.push({ cliente: c.nome, ok: false, erro: e.message });
    }
  }
  await d.from("config").update({ meta_sincronizado_em: new Date().toISOString() }).eq("id", 1);
  return resultado;
}

const OBJETIVOS: Record<string, string> = {
  OUTCOME_LEADS: "Leads", OUTCOME_ENGAGEMENT: "Engajamento", OUTCOME_TRAFFIC: "Tráfego", OUTCOME_AWARENESS: "Reconhecimento",
  OUTCOME_SALES: "Vendas", OUTCOME_APP_PROMOTION: "App", LEAD_GENERATION: "Leads", MESSAGES: "Mensagens", LINK_CLICKS: "Tráfego",
  POST_ENGAGEMENT: "Engajamento", REACH: "Alcance", BRAND_AWARENESS: "Reconhecimento", CONVERSIONS: "Conversões", VIDEO_VIEWS: "Visualizações",
};
export const nomeObjetivo = (o?: string) => (o ? OBJETIVOS[o] || o.replace("OUTCOME_", "").toLowerCase() : "—");

export type Campanha = {
  id: string; nome: string; status: string; objetivo: string; orcamento: number | null; tipoOrcamento: "dia" | "total" | null;
  gasto: number; impressoes: number; alcance: number; cliques: number; ctr: number; cpc: number; cpm: number; frequencia: number;
  leads: number; conversas: number; resultados: number; custoResultado: number; rotuloResultado: string;
};

/** Campanhas de uma conta no período, com os números de cada uma. */
export async function campanhasDoPeriodo(contaId: string, desde: string, ate: string): Promise<Campanha[]> {
  const act = `act_${contaId.replace(/^act_/, "")}`;
  const [lista, ins] = await Promise.all([
    todas(`${act}/campaigns`, { fields: "name,effective_status,objective,daily_budget,lifetime_budget", limit: "200" }),
    todas(`${act}/insights`, {
      level: "campaign",
      fields: "campaign_id,campaign_name,objective,spend,impressions,reach,inline_link_clicks,ctr,cpc,cpm,frequency,actions",
      time_range: JSON.stringify({ since: desde, until: ate }),
    }),
  ]);
  const porId = new Map(lista.map((c: any) => [c.id, c]));
  const vistos = new Set<string>();
  const out: Campanha[] = ins.map((i: any) => {
    vistos.add(i.campaign_id);
    const c: any = porId.get(i.campaign_id) || {};
    const leads = somaAcao(i.actions, ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"]);
    const conversas = somaAcao(i.actions, ["onsite_conversion.messaging_conversation_started_7d"]);
    const obj = c.objective || i.objective;
    const cliques = Number(i.inline_link_clicks || 0);
    const engaj = somaAcao(i.actions, ["post_engagement"]);
    let resultados = leads + conversas, rotulo = conversas > leads ? "conversas" : "leads";
    if (!resultados) {
      if (/TRAFFIC|LINK_CLICKS/.test(obj || "")) { resultados = cliques; rotulo = "cliques"; }
      else if (/ENGAGEMENT/.test(obj || "")) { resultados = engaj; rotulo = "engajamentos"; }
      else if (/AWARENESS|REACH/.test(obj || "")) { resultados = Number(i.reach || 0); rotulo = "pessoas"; }
    }
    const gasto = Number(i.spend || 0);
    return {
      id: i.campaign_id, nome: i.campaign_name, status: c.effective_status || "—", objetivo: nomeObjetivo(obj),
      orcamento: c.daily_budget ? Number(c.daily_budget) / 100 : c.lifetime_budget ? Number(c.lifetime_budget) / 100 : null,
      tipoOrcamento: c.daily_budget ? "dia" : c.lifetime_budget ? "total" : null,
      gasto, impressoes: Number(i.impressions || 0), alcance: Number(i.reach || 0), cliques, ctr: Number(i.ctr || 0), cpc: Number(i.cpc || 0),
      cpm: Number(i.cpm || 0), frequencia: Number(i.frequency || 0), leads, conversas, resultados,
      custoResultado: resultados ? gasto / resultados : 0, rotuloResultado: rotulo,
    };
  });
  // Ativas que ainda não gastaram no período também aparecem
  for (const c of lista as any[]) {
    if (vistos.has(c.id) || c.effective_status !== "ACTIVE") continue;
    out.push({ id: c.id, nome: c.name, status: c.effective_status, objetivo: nomeObjetivo(c.objective), orcamento: c.daily_budget ? Number(c.daily_budget) / 100 : c.lifetime_budget ? Number(c.lifetime_budget) / 100 : null, tipoOrcamento: c.daily_budget ? "dia" : c.lifetime_budget ? "total" : null, gasto: 0, impressoes: 0, alcance: 0, cliques: 0, ctr: 0, cpc: 0, cpm: 0, frequencia: 0, leads: 0, conversas: 0, resultados: 0, custoResultado: 0, rotuloResultado: "resultados" });
  }
  return out.sort((a, b) => (a.status === "ACTIVE" ? 0 : 1) - (b.status === "ACTIVE" ? 0 : 1) || b.gasto - a.gasto);
}

/** Gasto e resultados por dia no período (para o gráfico). */
export async function gastoPorDia(contaId: string, desde: string, ate: string) {
  const j = await todas(`act_${contaId.replace(/^act_/, "")}/insights`, { fields: "spend,actions", time_increment: "1", time_range: JSON.stringify({ since: desde, until: ate }) });
  return j.map((d: any) => ({ dia: d.date_start as string, gasto: Number(d.spend || 0), resultados: somaAcao(d.actions, ["lead", "onsite_conversion.lead_grouped", "onsite_conversion.messaging_conversation_started_7d"]) }));
}

/** Melhores anúncios do período (com miniatura). */
export async function melhoresAnuncios(contaId: string, desde: string, ate: string) {
  const act = `act_${contaId.replace(/^act_/, "")}`;
  const ins = await todas(`${act}/insights`, { level: "ad", fields: "ad_id,ad_name,campaign_name,spend,inline_link_clicks,ctr,actions", time_range: JSON.stringify({ since: desde, until: ate }), sort: "spend_descending", limit: "30" });
  const lista = ins.map((i: any) => {
    const res = somaAcao(i.actions, ["lead", "onsite_conversion.lead_grouped", "onsite_conversion.messaging_conversation_started_7d"]);
    return { id: i.ad_id, nome: i.ad_name, campanha: i.campaign_name, gasto: Number(i.spend || 0), cliques: Number(i.inline_link_clicks || 0), ctr: Number(i.ctr || 0), resultados: res, custo: res ? Number(i.spend || 0) / res : 0, thumb: null as string | null };
  }).filter((a: any) => a.gasto > 0);
  const top = lista.sort((a: any, b: any) => (a.custo || 1e9) - (b.custo || 1e9) || b.ctr - a.ctr).slice(0, 6);
  await Promise.all(top.map(async (a: any) => {
    try { const r = await graph(a.id, { fields: "creative{thumbnail_url,image_url}" }); a.thumb = r.creative?.image_url || r.creative?.thumbnail_url || null; } catch { /* sem miniatura */ }
  }));
  return top;
}


// ---------- Instagram ----------
const unix = (iso: string) => Math.floor(new Date(iso + "T03:00:00Z").getTime() / 1000);

/** Seguidores (agora), alcance, visualizações e interações do mês. */
export async function instagramDoMes(igId: string, mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
  const hoje = new Date().toISOString().slice(0, 10);
  const ate = fim <= hoje ? fim : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const out: Record<string, number> = {};
  if (mes === new Date().toISOString().slice(0, 7)) {
    const p = await graph(igId, { fields: "followers_count" });
    if (p.followers_count) out.seguidores_ig = p.followers_count;
  }
  const ins = await graph(`${igId}/insights`, { metric: "reach,views,total_interactions", period: "day", metric_type: "total_value", since: String(unix(`${mes}-01`)), until: String(unix(ate)) });
  for (const x of ins.data || []) {
    const v = Number(x.total_value?.value || 0);
    if (x.name === "reach") out.alcance = v;
    if (x.name === "views") out.visualizacoes = v;
    if (x.name === "total_interactions") out.interacoes = v;
  }
  // Novos seguidores e quem deixou de seguir no mês
  try {
    const f = await graph(`${igId}/insights`, { metric: "follows_and_unfollows", period: "day", metric_type: "total_value", breakdown: "follow_type", since: String(unix(`${mes}-01`)), until: String(unix(ate)) });
    for (const r of f.data?.[0]?.total_value?.breakdowns?.[0]?.results || []) {
      const t = r.dimension_values?.[0];
      if (t === "FOLLOWER") out.novos_seguidores = Number(r.value || 0);
      if (t === "NON_FOLLOWER") out.deixaram_seguir = Number(r.value || 0);
    }
  } catch { /* conta com menos de 100 seguidores não tem esse dado */ }
  // Cliques no link da bio (e nos botões de contato do perfil)
  for (const metrica of ["profile_links_taps", "website_clicks"]) {
    try {
      const r = await graph(`${igId}/insights`, { metric: metrica, period: "day", metric_type: "total_value", since: String(unix(`${mes}-01`)), until: String(unix(ate)) });
      const v = Number(r.data?.[0]?.total_value?.value || 0);
      if (v) { out.cliques_bio = (out.cliques_bio || 0) + v; break; }
    } catch { /* métrica indisponível nesta conta */ }
  }
  return out;
}

export type PostIG = { id: string; legenda: string; tipo: string; capa: string | null; link: string; data: string; curtidas: number; comentarios: number; alcance: number; views: number; salvos: number; compart: number; interacoes: number };

/** Posts do mês com os números de cada um, do melhor para o pior. */
export async function postsDoMes(igId: string, mes: string): Promise<{ perfil: any; posts: PostIG[] }> {
  const perfil = await graph(igId, { fields: "username,name,profile_picture_url,followers_count,media_count" });
  const midia = await todas(`${igId}/media`, { fields: "id,caption,media_type,media_product_type,thumbnail_url,media_url,permalink,timestamp,like_count,comments_count", limit: "50" });
  const doMes = midia.filter((x: any) => (x.timestamp || "").slice(0, 7) === mes).slice(0, 40);
  const posts: PostIG[] = await Promise.all(doMes.map(async (x: any) => {
    let alcance = 0, views = 0, salvos = 0, compart = 0, interacoes = 0;
    try {
      const i = await graph(`${x.id}/insights`, { metric: x.media_product_type === "STORY" ? "reach,views" : "reach,views,saved,shares,total_interactions" });
      for (const m of i.data || []) {
        const v = Number(m.values?.[0]?.value ?? m.total_value?.value ?? 0);
        if (m.name === "reach") alcance = v; if (m.name === "views") views = v; if (m.name === "saved") salvos = v;
        if (m.name === "shares") compart = v; if (m.name === "total_interactions") interacoes = v;
      }
    } catch { /* post sem insights */ }
    const tipo = x.media_product_type === "REELS" ? "Reels" : x.media_type === "CAROUSEL_ALBUM" ? "Carrossel" : x.media_type === "VIDEO" ? "Vídeo" : x.media_product_type === "STORY" ? "Story" : "Foto";
    return { id: x.id, legenda: (x.caption || "").slice(0, 120), tipo, capa: x.thumbnail_url || x.media_url || null, link: x.permalink, data: x.timestamp, curtidas: Number(x.like_count || 0), comentarios: Number(x.comments_count || 0), alcance, views, salvos, compart, interacoes: interacoes || Number(x.like_count || 0) + Number(x.comments_count || 0) + salvos + compart };
  }));
  return { perfil, posts: posts.sort((p, q) => q.interacoes - p.interacoes) };
}

/** Guarda os stories que estão no ar (o Meta apaga os números depois de 24h). */
export async function capturarStories(clienteId: string, igId: string) {
  const lista = await todas(`${igId}/stories`, { fields: "id,media_type,media_url,thumbnail_url,permalink,timestamp" });
  const d = db();
  let n = 0;
  for (const s of lista) {
    const linha: Record<string, any> = { id: s.id, cliente_id: clienteId, publicado_em: s.timestamp, tipo: s.media_type === "VIDEO" ? "Vídeo" : "Imagem", capa: s.thumbnail_url || s.media_url || null, link: s.permalink, atualizado_em: new Date().toISOString() };
    try {
      const i = await graph(`${s.id}/insights`, { metric: "reach,views,replies,shares,total_interactions,follows,profile_visits" });
      for (const m of i.data || []) {
        const v = Number(m.values?.[0]?.value ?? m.total_value?.value ?? 0);
        const k = ({ reach: "alcance", views: "views", replies: "respostas", shares: "compart", total_interactions: "interacoes", follows: "seguidores_ganhos", profile_visits: "visitas_perfil" } as Record<string, string>)[m.name];
        if (k) linha[k] = v;
      }
    } catch { /* sem números ainda */ }
    try {
      const nav = await graph(`${s.id}/insights`, { metric: "navigation", breakdown: "story_navigation_action_type" });
      for (const r of nav.data?.[0]?.total_value?.breakdowns?.[0]?.results || []) {
        const tipo = r.dimension_values?.[0];
        const k = ({ tap_forward: "avancos", tap_back: "voltas", tap_exit: "saidas", swipe_forward: "proximo" } as Record<string, string>)[tipo];
        if (k) linha[k] = Number(r.value || 0);
      }
    } catch { /* navegação indisponível */ }
    await d.from("stories_ig").upsert(linha, { onConflict: "id" });
    n++;
  }
  return n;
}
