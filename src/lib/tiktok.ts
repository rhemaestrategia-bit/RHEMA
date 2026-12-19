import "server-only";
import { db } from "./db";
import { mesAtual } from "./format";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function dadosDaPagina(html: string): any {
  const m = html.match(/<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

export function usuarioDoLink(link: string) {
  const m = (link || "").match(/@([A-Za-z0-9._]+)/);
  return m ? m[1] : (link || "").replace(/^@/, "").trim() || null;
}

/** Números públicos do perfil (seguidores, curtidas, vídeos). */
export async function perfilPublico(usuario: string) {
  const r = await fetch(`https://www.tiktok.com/@${encodeURIComponent(usuario)}?lang=pt-BR`, { headers: { "user-agent": UA, "accept-language": "pt-BR,pt;q=0.9" }, cache: "no-store" });
  const html = await r.text();
  const j = dadosDaPagina(html);
  const ui = j?.__DEFAULT_SCOPE__?.["webapp.user-detail"]?.userInfo;
  return { status: r.status, achou: !!ui, seguidores: ui?.stats?.followerCount ?? ui?.statsV2?.followerCount, curtidas: ui?.stats?.heartCount ?? ui?.statsV2?.heartCount, videos: ui?.stats?.videoCount ?? ui?.statsV2?.videoCount, nome: ui?.user?.nickname, secUid: ui?.user?.secUid, foto: ui?.user?.avatarThumb };
}

/** Números públicos de um vídeo pelo link. */
export async function videoPublico(link: string) {
  const r = await fetch(link, { headers: { "user-agent": UA, "accept-language": "pt-BR,pt;q=0.9" }, cache: "no-store", redirect: "follow" });
  const html = await r.text();
  const j = dadosDaPagina(html);
  const it = j?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
  return { status: r.status, achou: !!it, id: it?.id, legenda: it?.desc, criado: it?.createTime ? new Date(Number(it.createTime) * 1000).toISOString() : null, views: it?.stats?.playCount ?? it?.statsV2?.playCount, curtidas: it?.stats?.diggCount ?? it?.statsV2?.diggCount, comentarios: it?.stats?.commentCount ?? it?.statsV2?.commentCount, compartilhamentos: it?.stats?.shareCount ?? it?.statsV2?.shareCount, salvos: it?.stats?.collectCount ?? it?.statsV2?.collectCount };
}

export function idDoVideo(link: string) {
  const m = (link || "").match(/\/video\/(\d{8,})/);
  return m ? m[1] : null;
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Guarda (ou atualiza) um vídeo pelo link. Links curtos (vm.tiktok.com) são abertos para achar o vídeo. */
export async function guardarVideo(clienteId: string, link: string) {
  let url = link.trim();
  if (!url) return null;
  if (!/^https?:\/\//.test(url)) url = "https://" + url;
  const v = await videoPublico(url);
  if (!v.achou || !v.id) return null;
  const usuario = (url.match(/@([A-Za-z0-9._]+)/) || [])[1];
  const linha = {
    cliente_id: clienteId, video_id: v.id, url: usuario ? `https://www.tiktok.com/@${usuario}/video/${v.id}` : url,
    legenda: v.legenda || null, publicado_em: v.criado, views: v.views ?? null, curtidas: v.curtidas ?? null,
    comentarios: v.comentarios ?? null, compartilhamentos: v.compartilhamentos ?? null, salvos: v.salvos ?? null, atualizado_em: new Date().toISOString(),
  };
  await db().from("tiktok_videos").upsert(linha, { onConflict: "video_id" });
  return linha;
}

/** Atualiza perfil (seguidores, curtidas, vídeos) e os vídeos dos últimos 60 dias de cada cliente com TikTok. */
export async function sincronizarTiktok() {
  const d = db();
  const { data: clientes } = await d.from("clientes").select("id,tiktok_usuario").not("tiktok_usuario", "is", null).neq("status", "encerrado");
  const mes = mesAtual();
  const res: any[] = [];
  for (const c of clientes || []) {
    const usuario = usuarioDoLink(c.tiktok_usuario || "");
    if (!usuario) continue;
    try {
      const p = await perfilPublico(usuario);
      if (p.achou) {
        const linha: any = { cliente_id: c.id, competencia: `${mes}-01`, seguidores_tiktok: p.seguidores ?? null, tiktok_curtidas: p.curtidas ?? null, tiktok_videos: p.videos ?? null };
        const { data: existe } = await d.from("metricas").select("id").eq("cliente_id", c.id).eq("competencia", `${mes}-01`).maybeSingle();
        if (existe) await d.from("metricas").update(linha).eq("id", existe.id);
        else await d.from("metricas").insert(linha);
      }
      const desde = new Date(Date.now() - 60 * 864e5).toISOString();
      const { data: vids } = await d.from("tiktok_videos").select("url").eq("cliente_id", c.id).gte("publicado_em", desde);
      let n = 0;
      for (const v of vids || []) { await espera(600); if (await guardarVideo(c.id, v.url).catch(() => null)) n++; }
      res.push({ cliente: c.id, perfil: p.achou, videos: n });
    } catch (e: any) { res.push({ cliente: c.id, erro: e.message }); }
  }
  return res;
}
