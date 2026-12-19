import "server-only";
import { db } from "@/lib/db";

export const META_APP_ID = process.env.META_APP_ID || "1150188607822437";
export const META_CONFIG_ID = process.env.META_CONFIG_ID || "1924719035640584";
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
  const { data: cls } = await d.from("clientes").select("id,nome,meta_ad_account,instagram_id").not("meta_ad_account", "is", null);
  const resultado: { cliente: string; ok: boolean; erro?: string }[] = [];
  for (const c of cls || []) {
    try {
      const ins = await insightsDoMes(c.meta_ad_account, mes);
      const linha: Record<string, any> = { cliente_id: c.id, competencia: `${mes}-01`, atualizado_em: new Date().toISOString(), ...(ins || { meta_investimento: 0 }) };
      if (c.instagram_id) {
        try {
          const ig = await graph(c.instagram_id, { fields: "followers_count" });
          if (ig.followers_count) linha.seguidores_ig = ig.followers_count;
        } catch { /* sem permissão de Instagram ainda */ }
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
