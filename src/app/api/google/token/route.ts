import { NextResponse } from "next/server";
import { getStaff } from "@/lib/session";
import { tokenAcesso } from "@/lib/google";

export const dynamic = "force-dynamic";

/** Token curto do Google para o seletor do Drive (só para a equipe logada). */
export async function GET() {
  const p = await getStaff();
  if (!p || p.papel !== "admin") return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  const token = await tokenAcesso();
  if (!token) return NextResponse.json({ erro: "google" }, { status: 409 });
  return NextResponse.json({ token, chave: process.env.NEXT_PUBLIC_GOOGLE_API_KEY || null, app: (process.env.GOOGLE_CLIENT_ID || "").split("-")[0] }, { headers: { "Cache-Control": "no-store" } });
}
