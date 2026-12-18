import { NextResponse } from "next/server";
import { authClient } from "@/lib/db";
import { getStaff } from "@/lib/session";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await authClient();
    await sb.auth.exchangeCodeForSession(code);
  }
  const staff = await getStaff();
  if (!staff) {
    const sb = await authClient();
    await sb.auth.signOut();
    return NextResponse.redirect(new URL("/login?erro=acesso", url.origin));
  }
  return NextResponse.redirect(new URL(staff.papel === "admin" ? "/painel" : "/editor", url.origin));
}
