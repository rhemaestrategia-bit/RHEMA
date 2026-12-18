import { NextResponse } from "next/server";
import { authClient } from "@/lib/db";
import { clearClienteSession } from "@/lib/session";

export async function GET(req: Request) {
  const sb = await authClient();
  await sb.auth.signOut();
  await clearClienteSession();
  return NextResponse.redirect(new URL("/", req.url));
}
