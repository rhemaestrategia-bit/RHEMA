import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStaff } from "@/lib/session";
import { publicarPendentes } from "@/lib/publicar";

export const maxDuration = 60;

// Chamado a cada 5 minutos pelo Supabase (pg_cron) com a chave guardada em config.
export async function GET(req: Request) {
  const chave = req.headers.get("x-chave");
  let ok = false;
  if (chave) {
    const { data } = await db().from("config").select("publicar_chave").eq("id", 1).single();
    ok = !!data?.publicar_chave && data.publicar_chave === chave;
  } else {
    const p = await getStaff();
    ok = p?.papel === "admin";
  }
  if (!ok) return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  return NextResponse.json(await publicarPendentes());
}
