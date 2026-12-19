"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { notificar } from "@/lib/notify";
import { linkDoDrive, valorEdicao } from "@/lib/editor";

export async function entregarEdicao(fd: FormData) {
  const p = await requireStaff();
  const id = String(fd.get("id"));
  const d = db();
  const { data: t } = await d.from("tarefas").select("editor_id,etapa,cliente_id,formato,tipo_edicao,titulo").eq("id", id).single();
  if (!t || (t.editor_id !== p.id && p.papel !== "admin")) return;
  const arquivo = String(fd.get("arquivo_url") || "").trim() || null;
  const nota = String(fd.get("nota") || "").trim() || null;
  const pronto = fd.get("pronto") === "1";
  if (pronto && (!arquivo || !linkDoDrive(arquivo))) return; // o formulário já avisa; aqui só garante
  const upd: any = {};
  if (arquivo) upd.arquivo_url = arquivo;
  if (pronto) {
    const { data: valores } = await d.from("valores_editor").select("*").eq("editor_id", t.editor_id || p.id);
    upd.etapa = "revisao";
    upd.editado_em = new Date().toISOString();
    upd.valor_editor = valorEdicao(t, t.editor_id || p.id, valores || []);
  } else if (t.etapa === "roteiro" || t.etapa === "gravacao") upd.etapa = "edicao";
  if (Object.keys(upd).length) await d.from("tarefas").update(upd).eq("id", id);
  const autor = p.nome || p.email;
  if (pronto) {
    await d.from("tarefa_eventos").insert({ tarefa_id: id, autor, tipo: "entregue", mensagem: "enviou o vídeo final para revisão" });
    const { data: info } = await d.from("tarefas").select("titulo,cliente:clientes(nome)").eq("id", id).single();
    await notificar({ admins: true }, { titulo: `${autor} entregou uma peça`, texto: `${(info as any)?.cliente?.nome} · ${info?.titulo} — pronta para revisar`, url: `/painel/tarefas/${id}` });
  }
  if (nota) await d.from("tarefa_eventos").insert({ tarefa_id: id, autor, tipo: "comentario", mensagem: nota });
  revalidatePath("/editor");
  revalidatePath("/painel", "layout");
}
