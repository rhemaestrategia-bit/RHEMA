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
  await db().from("config").update({ meta_token: j.access_token, meta_conectado_em: new Date().toISOString() }).eq("id", 1);
  return volta("ok");
}
