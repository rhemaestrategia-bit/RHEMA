import { NextResponse } from "next/server";
import { authClient } from "@/lib/db";
import { getStaff } from "@/lib/session";
import { cookies } from "next/headers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await authClient();
    await sb.auth.exchangeCodeForSession(code);
  }
  const store = await cookies();
  const next = store.get("rhema_next")?.value;
  store.delete("rhema_next");
  const staff = await getStaff();
  if (staff && next === "/nova-senha") return NextResponse.redirect(new URL("/nova-senha", url.origin));
  if (!staff) {
    const sb = await authClient();
    await sb.auth.signOut();
    return NextResponse.redirect(new URL("/login?erro=acesso", url.origin));
  }
  return NextResponse.redirect(new URL(staff.papel === "admin" ? "/painel" : "/editor", url.origin));
}
