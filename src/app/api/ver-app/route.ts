import { NextResponse } from "next/server";
import { requireAdmin, setClienteSession } from "@/lib/session";

/** A admin abre o app exatamente como o cliente vê. */
export async function GET(req: Request) {
  await requireAdmin();
  const id = new URL(req.url).searchParams.get("cliente");
  if (!id) return NextResponse.redirect(new URL("/painel/clientes", req.url));
  await setClienteSession(id);
  return NextResponse.redirect(new URL("/app", req.url));
}
