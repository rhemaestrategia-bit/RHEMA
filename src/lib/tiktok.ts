import "server-only";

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
  const ud = j?.__DEFAULT_SCOPE__?.["webapp.user-detail"];
  return { status: r.status, tamanho: html.length, temScript: html.includes("__UNIVERSAL_DATA_FOR_REHYDRATION__"), chaves: j ? Object.keys(j.__DEFAULT_SCOPE__ || {}) : null, codigo: ud?.statusCode, msg: ud?.statusMsg, achou: !!ui, seguidores: ui?.stats?.followerCount ?? ui?.statsV2?.followerCount, curtidas: ui?.stats?.heartCount ?? ui?.statsV2?.heartCount, videos: ui?.stats?.videoCount ?? ui?.statsV2?.videoCount, nome: ui?.user?.nickname, secUid: ui?.user?.secUid, foto: ui?.user?.avatarThumb };
}

/** Números públicos de um vídeo pelo link. */
export async function videoPublico(link: string) {
  const r = await fetch(link, { headers: { "user-agent": UA, "accept-language": "pt-BR,pt;q=0.9" }, cache: "no-store", redirect: "follow" });
  const html = await r.text();
  const j = dadosDaPagina(html);
  const it = j?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
  return { status: r.status, achou: !!it, id: it?.id, legenda: it?.desc, criado: it?.createTime ? new Date(Number(it.createTime) * 1000).toISOString() : null, views: it?.stats?.playCount ?? it?.statsV2?.playCount, curtidas: it?.stats?.diggCount ?? it?.statsV2?.diggCount, comentarios: it?.stats?.commentCount ?? it?.statsV2?.commentCount, compartilhamentos: it?.stats?.shareCount ?? it?.statsV2?.shareCount, salvos: it?.stats?.collectCount ?? it?.statsV2?.collectCount };
}
