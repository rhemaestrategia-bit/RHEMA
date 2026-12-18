import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { getStaff } from "@/lib/session";
import { googleConfigurado, urlAutorizacao } from "@/lib/google";

export async function GET(req: Request) {
  const staff = await getStaff();
  const origem = new URL(req.url).origin;
  if (!staff || staff.papel !== "admin") return NextResponse.redirect(new URL("/login", origem));
  if (!googleConfigurado()) return NextResponse.redirect(new URL("/painel/config?google=sem-chaves", origem));
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("rhema_google_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(urlAutorizacao(`${origem}/api/google/callback`, state));
}
