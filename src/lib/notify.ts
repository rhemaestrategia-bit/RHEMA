import "server-only";
import * as webpush from "web-push";
import { db } from "./db";

type Msg = { titulo: string; texto?: string; url?: string };
type Para = { perfis?: string[]; admins?: boolean; cliente?: string | null };

// Chaves VAPID: criadas sozinhas na primeira vez e guardadas no banco.
export async function chavesVapid() {
  const d = db();
  const { data } = await d.from("config").select("vapid_publica,vapid_privada").eq("id", 1).single();
  if (data?.vapid_publica && data?.vapid_privada) return { pub: data.vapid_publica, priv: data.vapid_privada };
  const k = webpush.generateVAPIDKeys();
  await d.from("config").update({ vapid_publica: k.publicKey, vapid_privada: k.privateKey }).eq("id", 1).is("vapid_publica", null);
  const { data: again } = await d.from("config").select("vapid_publica,vapid_privada").eq("id", 1).single();
  return { pub: again!.vapid_publica, priv: again!.vapid_privada };
}

// Grava o aviso no app (sininho) e manda push para os aparelhos ativados.
export async function notificar(para: Para, msg: Msg) {
  try {
    const d = db();
    let perfis = [...(para.perfis || [])].filter(Boolean);
    if (para.admins) {
      const { data } = await d.from("perfis").select("id").eq("papel", "admin").eq("ativo", true);
      perfis.push(...(data || []).map((p) => p.id));
    }
    perfis = [...new Set(perfis)];
    const linhas = [
      ...perfis.map((id) => ({ perfil_id: id, titulo: msg.titulo, texto: msg.texto || null, url: msg.url || null })),
      ...(para.cliente ? [{ cliente_id: para.cliente, titulo: msg.titulo, texto: msg.texto || null, url: msg.url || null }] : []),
    ];
    if (!linhas.length) return;
    await d.from("notificacoes").insert(linhas);

    let q = d.from("push_inscricoes").select("*");
    const filtros: string[] = [];
    if (perfis.length) filtros.push(`perfil_id.in.(${perfis.join(",")})`);
    if (para.cliente) filtros.push(`cliente_id.eq.${para.cliente}`);
    q = q.or(filtros.join(","));
    const { data: subs } = await q;
    if (!subs?.length) return;
    const k = await chavesVapid();
    webpush.setVapidDetails("mailto:contato@rhema.app", k.pub, k.priv);
    const payload = JSON.stringify({ titulo: msg.titulo, texto: msg.texto || "", url: msg.url || "/" });
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600 });
        } catch (e: any) {
          if (e?.statusCode === 404 || e?.statusCode === 410) await d.from("push_inscricoes").delete().eq("id", s.id);
        }
      })
    );
  } catch (e) {
    console.error("notificar", e);
  }
}
