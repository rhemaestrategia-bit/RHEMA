import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getStaff } from "@/lib/session";
import { db } from "@/lib/db";
import { trocarCodigo } from "@/lib/google";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origem = url.origin;
  const staff = await getStaff();
  if (!staff || staff.papel !== "admin") return NextResponse.redirect(new URL("/login", origem));
  const store = await cookies();
  const state = store.get("rhema_google_state")?.value;
  store.delete("rhema_google_state");
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return NextResponse.redirect(new URL("/painel/config?google=erro", origem));
  try {
    const tk = await trocarCodigo(code, `${origem}/api/google/callback`);
    let email: string | null = null;
    if (tk.id_token) {
      try {
        email = JSON.parse(Buffer.from(tk.id_token.split(".")[1], "base64url").toString()).email || null;
      } catch {}
    }
    const upd: any = { google_email: email };
    if (tk.refresh_token) upd.google_refresh_token = tk.refresh_token;
    await db().from("config").update(upd).eq("id", 1);
    return NextResponse.redirect(new URL("/painel/config?google=ok", origem));
  } catch (e) {
    console.error(e);
    return NextResponse.redirect(new URL("/painel/config?google=erro", origem));
  }
}
