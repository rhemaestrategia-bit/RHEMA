import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/session";
import { baseUrl } from "@/lib/format";
import { META_APP_ID, META_CONFIG_ID } from "@/lib/meta";

export async function GET() {
  await requireAdmin();
  const state = crypto.randomUUID();
  (await cookies()).set("rhema_meta_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  const u = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  u.searchParams.set("client_id", META_APP_ID);
  u.searchParams.set("redirect_uri", `${await baseUrl()}/api/meta/callback`);
  u.searchParams.set("config_id", META_CONFIG_ID);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("override_default_response_type", "true");
  u.searchParams.set("state", state);
  return NextResponse.redirect(u);
}
