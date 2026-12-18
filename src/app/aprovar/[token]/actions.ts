"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { notificar } from "@/lib/notify";

async function buscar(token: string) {
  const { data } = await db().from("tarefas").select("id,titulo,etapa,editor_id,cliente:clientes(nome)").eq("token_aprovacao", token).maybeSingle();
  return data as any;
}

export async function aprovar(fd: FormData) {
  const token = String(fd.get("token"));
  const t = await buscar(token);
  if (!t || t.etapa !== "aprovacao") redirect(`/aprovar/${token}`);
  const d = db();
  await d.from("tarefas").update({ etapa: "agendado", aprovado_em: new Date().toISOString(), aprovado_por: t.cliente?.nome || "Cliente" }).eq("id", t.id);
  await d.from("tarefa_eventos").insert({ tarefa_id: t.id, autor: t.cliente?.nome || "Cliente", tipo: "aprovado", mensagem: "aprovou pelo link" });
  await notificar({ admins: true, perfis: t.editor_id ? [t.editor_id] : [] }, { titulo: `✅ ${t.cliente?.nome} aprovou`, texto: t.titulo, url: `/painel/tarefas/${t.id}` });
  redirect(`/aprovar/${token}?ok=aprovado`);
}

export async function pedirAjuste(fd: FormData) {
  const token = String(fd.get("token"));
  const comentario = String(fd.get("comentario") || "").trim();
  const t = await buscar(token);
  if (!t || t.etapa !== "aprovacao" || !comentario) redirect(`/aprovar/${token}`);
  const d = db();
  await d.from("tarefas").update({ etapa: "ajuste" }).eq("id", t.id);
  await d.from("tarefa_eventos").insert({ tarefa_id: t.id, autor: t.cliente?.nome || "Cliente", tipo: "comentario", mensagem: `Ajuste: ${comentario}` });
  await notificar({ admins: true, perfis: t.editor_id ? [t.editor_id] : [] }, { titulo: `✏️ ${t.cliente?.nome} pediu ajuste`, texto: `${t.titulo}: ${comentario}`, url: t.editor_id ? "/editor" : `/painel/tarefas/${t.id}` });
  redirect(`/aprovar/${token}?ok=ajuste`);
}
