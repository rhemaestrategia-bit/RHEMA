import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { configurarCorsR2 } from "@/lib/r2";

/** Libera os endereços da plataforma para enviar arquivos direto ao R2. */
export async function GET() {
  await requireAdmin();
  try {
    return NextResponse.json(await configurarCorsR2());
  } catch (e: any) {
    return NextResponse.json({ ok: false, erro: e.message }, { status: 500 });
  }
}
