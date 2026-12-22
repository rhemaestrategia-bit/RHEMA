"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { r2Ligado, urlEnvioR2, urlPublicaR2, apagarR2 } from "@/lib/r2";

/** Gera um endereço para o navegador enviar o arquivo direto para o armazenamento (sem limite de 4 MB da Vercel). */
export async function enderecoDeEnvio(tarefaId: string, nome: string, tipo = "application/octet-stream", tamanho = 0) {
  await requireAdmin();
  const d = db();
  // Até 45 MB vai para o Supabase (aceita envio de qualquer endereço); o R2 fica para vídeos grandes.
  if (r2Ligado() && tamanho > 45 * 1024 * 1024) {
    const ext = (nome.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const caminho = `${tarefaId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    return { caminho: `r2:${caminho}`, url: await urlEnvioR2(caminho, tipo), publica: urlPublicaR2(caminho), limite: 4 * 1024 ** 3 };
  }
  if (tamanho > 50 * 1024 * 1024) throw new Error("Arquivos acima de 50 MB precisam do Cloudflare R2 ligado (Configurações).");
  const { data: buckets } = await d.storage.listBuckets();
  if (!(buckets || []).some((b) => b.name === "publicar")) await d.storage.createBucket("publicar", { public: true });
  const ext = (nome.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const caminho = `${tarefaId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { data, error } = await d.storage.from("publicar").createSignedUploadUrl(caminho);
  if (error || !data) throw new Error(error?.message || "Não deu para preparar o envio");
  return { caminho, url: data.signedUrl, publica: d.storage.from("publicar").getPublicUrl(caminho).data.publicUrl, limite: 50 * 1024 * 1024 };
}

export async function agendarPublicacao(fd: FormData) {
  const p = await requireAdmin();
  const tarefa_id = String(fd.get("tarefa_id"));
  const d = db();
  const { data: t } = await d.from("tarefas").select("cliente_id,legenda").eq("id", tarefa_id).single();
  const midias = JSON.parse(String(fd.get("midias") || "[]"));
  const data = String(fd.get("data")), hora = String(fd.get("hora") || "09:00");
  const quando = new Date(`${data}T${hora}:00-03:00`);
  const legenda = String(fd.get("legenda") ?? t?.legenda ?? "");
  if (!midias.length) redirect(`/painel/tarefas/${tarefa_id}?pub=sem-arquivo#publicar`);
  const tipo = String(fd.get("tipo"));
  // Vários stories: cada arquivo vira uma publicação, 5 minutos depois da anterior, na ordem escolhida.
  const linhas = tipo === "story" && midias.length > 1
    ? midias.map((m: any, i: number) => ({ tarefa_id, cliente_id: t!.cliente_id, tipo, midias: [m], legenda: "", agendado_para: new Date(quando.getTime() + i * 5 * 60000).toISOString(), criado_por: p.nome || p.email }))
    : [{ tarefa_id, cliente_id: t!.cliente_id, tipo, midias, legenda, agendado_para: quando.toISOString(), criado_por: p.nome || p.email }];
  await d.from("publicacoes").insert(linhas);
  // A capa escolhida também vira a capa do post no app do cliente
  const capa = midias.find((m: any) => m.capa);
  if (capa) {
    try {
      const r = await fetch(capa.url);
      if (r.ok) {
        const { data: buckets } = await d.storage.listBuckets();
        if (!(buckets || []).some((b) => b.name === "capas")) await d.storage.createBucket("capas", { public: true });
        const caminho = `${tarefa_id}-${Date.now()}.jpg`;
        await d.storage.from("capas").upload(caminho, Buffer.from(await r.arrayBuffer()), { contentType: "image/jpeg", upsert: true });
        await d.from("tarefas").update({ capa_url: d.storage.from("capas").getPublicUrl(caminho).data.publicUrl }).eq("id", tarefa_id);
      }
    } catch { /* capa no app é opcional */ }
  }
  if (legenda && legenda !== t?.legenda) await d.from("tarefas").update({ legenda }).eq("id", tarefa_id);
  await d.from("tarefas").update({ etapa: "agendado", data_publicacao: data }).eq("id", tarefa_id).neq("etapa", "publicado");
  revalidatePath(`/painel/tarefas/${tarefa_id}`);
  revalidatePath("/painel/producao");
  redirect(`/painel/tarefas/${tarefa_id}?pub=ok#publicar`);
}

export async function cancelarPublicacao(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const d = db();
  const { data: p } = await d.from("publicacoes").select("tarefa_id,midias,status").eq("id", id).single();
  if (p && p.status !== "publicado") {
    const caminhos: string[] = (p.midias || []).map((m: any) => m.caminho).filter(Boolean);
    const r2 = caminhos.filter((c) => c.startsWith("r2:")).map((c) => c.slice(3)), sb = caminhos.filter((c) => !c.startsWith("r2:"));
    if (sb.length) await d.storage.from("publicar").remove(sb);
    if (r2.length) await apagarR2(r2);
    await d.from("publicacoes").update({ status: "cancelado", midias: [] }).eq("id", id);
  }
  revalidatePath("/painel/producao/programados");
  const volta = String(fd.get("volta") || "");
  if (volta) redirect(volta);
}

export async function tentarDeNovo(fd: FormData) {
  await requireAdmin();
  await db().from("publicacoes").update({ status: "agendado", erro: null, tentativas: 0, container_id: null, agendado_para: new Date().toISOString() }).eq("id", String(fd.get("id")));
  revalidatePath("/painel/producao/programados");
  const volta = String(fd.get("volta") || "");
  if (volta) redirect(volta);
}
