import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/session";
import { baseUrl } from "@/lib/format";
import { db } from "@/lib/db";
import { META_APP_ID } from "@/lib/meta";

export async function GET(req: Request) {
  await requireAdmin();
  const url = new URL(req.url);
  const base = await baseUrl();
  const volta = (s: string) => NextResponse.redirect(`${base}/painel/config?meta=${s}`);
  const jar = await cookies();
  if (!url.searchParams.get("code") || url.searchParams.get("state") !== jar.get("rhema_meta_state")?.value) return volta("erro");
  jar.delete("rhema_meta_state");
  if (!process.env.META_APP_SECRET) return volta("sem-chave");
  const t = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
  t.searchParams.set("client_id", META_APP_ID);
  t.searchParams.set("client_secret", process.env.META_APP_SECRET);
  t.searchParams.set("redirect_uri", `${base}/api/meta/callback`);
  t.searchParams.set("code", url.searchParams.get("code")!);
  const j = await (await fetch(t, { cache: "no-store" })).json();
  if (!j.access_token) return volta("erro");
  // Troca por um token de longa duração (cerca de 60 dias)
  const l = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
  l.searchParams.set("grant_type", "fb_exchange_token");
  l.searchParams.set("client_id", META_APP_ID);
  l.searchParams.set("client_secret", process.env.META_APP_SECRET);
  l.searchParams.set("fb_exchange_token", j.access_token);
  const longo = await (await fetch(l, { cache: "no-store" })).json();
  const token = longo.access_token || j.access_token;
  const expira = longo.expires_in ? new Date(Date.now() + longo.expires_in * 1000).toISOString() : null;
  await db().from("config").update({ meta_token: token, meta_conectado_em: new Date().toISOString(), meta_expira_em: expira }).eq("id", 1);
  return volta("ok");
}
