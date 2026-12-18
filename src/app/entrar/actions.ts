"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setClienteSession, clearClienteSession } from "@/lib/session";

export async function entrarComCodigo(fd: FormData) {
  const codigo = String(fd.get("codigo") || "").trim().toUpperCase();
  if (!codigo) redirect("/entrar?erro=1");
  const { data } = await db().from("clientes").select("id,status").eq("codigo_acesso", codigo).maybeSingle();
  if (!data || data.status === "encerrado") redirect("/entrar?erro=1");
  await setClienteSession(data.id);
  redirect("/app");
}

export async function sairCliente() {
  await clearClienteSession();
  redirect("/entrar");
}
