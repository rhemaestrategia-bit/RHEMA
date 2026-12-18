"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { notificar } from "@/lib/notify";

async function tarefaDoCliente(id: string) {
  const c = await requireCliente();
  const { data: t } = await db().from("tarefas").select("id,titulo,etapa,editor_id,cliente_id").eq("id", id).maybeSingle();
  if (!t || t.cliente_id !== c.id || t.etapa !== "aprovacao") return null;
  return { c, t };
}

export async function aprovarPost(fd: FormData) {
  const r = await tarefaDoCliente(String(fd.get("id")));
  if (!r) return;
  const { c, t } = r;
  const d = db();
  await d.from("tarefas").update({ etapa: "agendado", aprovado_em: new Date().toISOString(), aprovado_por: c.contato_nome || c.nome }).eq("id", t.id);
  await d.from("tarefa_eventos").insert({ tarefa_id: t.id, autor: c.contato_nome || c.nome, tipo: "aprovado", mensagem: "aprovou no app" });
  await notificar({ admins: true, perfis: t.editor_id ? [t.editor_id] : [] }, { titulo: `✅ ${c.nome} aprovou`, texto: t.titulo, url: `/painel/tarefas/${t.id}` });
  revalidatePath("/app/aprovacoes");
}

export async function pedirAjustePost(fd: FormData) {
  const comentario = String(fd.get("comentario") || "").trim().slice(0, 1000);
  if (!comentario) return;
  const r = await tarefaDoCliente(String(fd.get("id")));
  if (!r) return;
  const { c, t } = r;
  const d = db();
  await d.from("tarefas").update({ etapa: "ajuste" }).eq("id", t.id);
  await d.from("tarefa_eventos").insert({ tarefa_id: t.id, autor: c.contato_nome || c.nome, tipo: "comentario", mensagem: `Ajuste: ${comentario}` });
  await notificar({ admins: true, perfis: t.editor_id ? [t.editor_id] : [] }, { titulo: `✏️ ${c.nome} pediu ajuste`, texto: `${t.titulo}: ${comentario}`, url: t.editor_id ? "/editor" : `/painel/tarefas/${t.id}` });
  revalidatePath("/app/aprovacoes");
}
