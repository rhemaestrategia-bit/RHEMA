"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setClienteSession, clearClienteSession } from "@/lib/session";

export async function entrarComCodigo(fd: FormData) {
  const codigo = String(fd.get("codigo") || "").trim().toUpperCase();
  if (!codigo) redirect("/entrar?erro=1");
  const { data } = await db().from("clientes").select("id,status").eq("codigo_acesso", codigo).maybeSingle();
  if (!data || data.status === "encerrado") redirect(`/entrar?erro=1&volta=${encodeURIComponent(String(fd.get("volta") || "/app"))}`);
  await setClienteSession(data.id);
  const volta = String(fd.get("volta") || "/app");
  redirect(volta.startsWith("/app") ? volta : "/app");
}

export async function sairCliente() {
  await clearClienteSession();
  redirect("/entrar");
}
