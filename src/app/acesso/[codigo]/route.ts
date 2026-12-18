import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setClienteSession } from "@/lib/session";

// Link enviado no WhatsApp: entra direto, sem digitar o código.
export async function GET(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const cod = decodeURIComponent(codigo).trim().toUpperCase();
  const { data } = await db().from("clientes").select("id,status").eq("codigo_acesso", cod).maybeSingle();
  if (!data || data.status === "encerrado") return NextResponse.redirect(new URL("/entrar?erro=1", req.url));
  await setClienteSession(data.id);
  return NextResponse.redirect(new URL("/app", req.url));
}
