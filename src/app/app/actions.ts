"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { notificar } from "@/lib/notify";

/** O cliente dá a nota (0 a 10) do mês que passou. */
export async function avaliarMes(fd: FormData) {
  const c = await requireCliente();
  const mes = String(fd.get("mes") || "");
  const nota = Number(fd.get("nota"));
  if (!/^\d{4}-\d{2}$/.test(mes) || !Number.isInteger(nota) || nota < 0 || nota > 10) return;
  const comentario = String(fd.get("comentario") || "").trim().slice(0, 1000) || null;
  await db().from("avaliacoes").upsert({ cliente_id: c.id, mes, nota, comentario, autor: c.contato_nome || c.nome }, { onConflict: "cliente_id,mes" });
  await notificar({ admins: true }, { titulo: `${nota >= 9 ? "💜" : nota >= 7 ? "🙂" : "⚠️"} ${c.nome} deu nota ${nota}`, texto: comentario || "Avaliação do mês no app", url: "/painel" });
  revalidatePath("/app");
}
