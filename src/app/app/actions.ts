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

/** O cliente confirma que leu e concorda com os combinados do contrato. */
export async function aceitarCombinados(fd: FormData) {
  const c = await requireCliente();
  const id = String(fd.get("id") || "");
  const d = db();
  const { data: ct } = await d.from("contratos").select("id,cliente_id,titulo").eq("id", id).maybeSingle();
  if (!ct || ct.cliente_id !== c.id) return;
  const quem = c.contato_nome || c.nome;
  await d.from("contratos").update({ aceito_em: new Date().toISOString(), aceito_por: quem }).eq("id", id);
  await notificar({ admins: true }, { titulo: `📜 ${c.nome} aceitou os combinados`, texto: `${quem} leu e concordou com "${ct.titulo}"`, url: `/painel/clientes/${c.id}?aba=contratos` });
  revalidatePath("/app"); revalidatePath("/app/contrato");
}
