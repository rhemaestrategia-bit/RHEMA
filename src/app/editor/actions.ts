"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { notificar } from "@/lib/notify";

export async function entregarEdicao(fd: FormData) {
  const p = await requireStaff();
  const id = String(fd.get("id"));
  const d = db();
  const { data: t } = await d.from("tarefas").select("editor_id,etapa").eq("id", id).single();
  if (!t || (t.editor_id !== p.id && p.papel !== "admin")) return;
  const arquivo = String(fd.get("arquivo_url") || "").trim() || null;
  const nota = String(fd.get("nota") || "").trim() || null;
  const pronto = fd.get("pronto") === "1";
  const upd: any = {};
  if (arquivo) upd.arquivo_url = arquivo;
  if (pronto) upd.etapa = "revisao";
  else if (t.etapa === "roteiro" || t.etapa === "gravacao") upd.etapa = "edicao";
  if (Object.keys(upd).length) await d.from("tarefas").update(upd).eq("id", id);
  const autor = p.nome || p.email;
  if (pronto) {
    await d.from("tarefa_eventos").insert({ tarefa_id: id, autor, tipo: "entregue", mensagem: "enviou para revisão" });
    const { data: info } = await d.from("tarefas").select("titulo,cliente:clientes(nome)").eq("id", id).single();
    await notificar({ admins: true }, { titulo: `${autor} entregou uma peça`, texto: `${(info as any)?.cliente?.nome} · ${info?.titulo} — pronta para revisar`, url: `/painel/tarefas/${id}` });
  }
  if (nota) await d.from("tarefa_eventos").insert({ tarefa_id: id, autor, tipo: "comentario", mensagem: nota });
  revalidatePath("/editor");
}
