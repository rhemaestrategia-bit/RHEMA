import { NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { filhosDaPasta, baixarArquivo } from "@/lib/google";
import { r2Ligado, urlEnvioR2, urlPublicaR2 } from "@/lib/r2";

export const maxDuration = 300;

/**
 * Prepara (e, com programar=1 e o Instagram do cliente ligado, programa) posts de feed a partir de pastas do Drive.
 * Cada pasta: um vídeo (Reels), uma imagem (capa) e um .txt (legenda). Arquivos "._" do Mac são ignorados.
 * Uso: /api/posts-lote?cliente=<id>&hora=13:00&editor=<perfil>&programar=1&itens=<pasta>~<AAAA-MM-DD>,<pasta>~<AAAA-MM-DD>
 */
export async function GET(req: Request) {
  const p = await requireAdmin();
  const u = new URL(req.url);
  const cliente = u.searchParams.get("cliente")!;
  const hora = u.searchParams.get("hora") || "18:00";
  const editor = u.searchParams.get("editor") || null;
  const programar = u.searchParams.get("programar") === "1";
  const itens = (u.searchParams.get("itens") || "").split(",").map((x) => x.split("~")).filter((x) => x.length === 2);
  const d = db();
  const { data: c } = await d.from("clientes").select("nome,instagram_id").eq("id", cliente).single();
  const { data: modelo } = await d.from("tarefas").select("marca_id").eq("cliente_id", cliente).not("marca_id", "is", null).limit(1).maybeSingle();
  const resumo: any[] = [];
  for (const [pasta, data] of itens) {
    try {
      const arqs = (await filhosDaPasta(pasta)).filter((f) => !f.name.startsWith("."));
      const video = arqs.find((f) => f.mimeType.startsWith("video/"));
      const capa = arqs.find((f) => f.mimeType.startsWith("image/"));
      const txt = arqs.find((f) => f.mimeType === "text/plain" || /\.txt$/i.test(f.name));
      const bruto = txt ? (await baixarArquivo(txt.id)).toString("utf8").replace(/\r/g, "").trim() : "";
      // Formato "HEADLINE (...) / OUTRAS IDEIAS / DESCRIÇÃO": a legenda é só a descrição; a headline vira o tema.
      const iDesc = bruto.search(/^\s*DESCRI[ÇC][ÃA]O\s*:?\s*$/im);
      const legenda = (iDesc >= 0 ? bruto.slice(iDesc).replace(/^\s*DESCRI[ÇC][ÃA]O\s*:?\s*\n/i, "") : bruto).trim().slice(0, 2200);
      const headline = (bruto.match(/HEADLINE[^\n]*\n+([^\n]+)/i) || [])[1]?.trim() || "";
      const nome = video?.name.replace(/\.[^.]+$/, "") || "";
      const link = `https://drive.google.com/drive/folders/${pasta}`;
      let { data: t } = await d.from("tarefas").select("id").eq("cliente_id", cliente).eq("formato", "Post").eq("data_publicacao", data).maybeSingle();
      const dados: any = { titulo: `Post · ${data.slice(8, 10)}/${data.slice(5, 7)}${headline ? ` · ${headline}` : nome ? ` · ${nome}` : ""}`, detalhe: headline || null, legenda, pasta_exportar: link, arquivo_url: video ? `https://drive.google.com/file/d/${video.id}/view` : null, etapa: "revisao" };
      if (editor) Object.assign(dados, { editor_id: editor, editado_em: new Date().toISOString(), valor_editor: 0 });
      if (t) await d.from("tarefas").update(dados).eq("id", t.id);
      else t = (await d.from("tarefas").insert({ cliente_id: cliente, marca_id: modelo?.marca_id || null, formato: "Post", redes: "Instagram", data_publicacao: data, ...dados }).select("id").single()).data;
      const item: any = { data, nome, legenda: legenda.slice(0, 70), video: video ? `${Math.round(Number(video.size || 0) / 1e6)} MB` : "sem vídeo", capa: !!capa };
      if (programar && c?.instagram_id && video) {
        const { count } = await d.from("publicacoes").select("id", { count: "exact", head: true }).eq("tarefa_id", t!.id).in("status", ["agendado", "processando", "publicado"]);
        if (count) item.programado = "já estava";
        else {
          const midias: any[] = [];
          const vb = await baixarArquivo(video.id);
          const cam = `${t!.id}/${Date.now()}.mp4`;
          if (r2Ligado()) {
            const r = await fetch(await urlEnvioR2(cam, "video/mp4"), { method: "PUT", headers: { "content-type": "video/mp4" }, body: new Uint8Array(vb) });
            if (!r.ok) throw new Error(`Falha ao enviar o vídeo (${r.status})`);
            midias.push({ url: urlPublicaR2(cam), caminho: `r2:${cam}`, video: true });
          } else {
            const up = await d.storage.from("publicar").upload(cam, vb, { contentType: "video/mp4", upsert: true });
            if (up.error) throw new Error(up.error.message);
            midias.push({ url: d.storage.from("publicar").getPublicUrl(cam).data.publicUrl, caminho: cam, video: true });
          }
          if (capa) {
            const cb = await sharp(await baixarArquivo(capa.id)).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
            const cc = `${t!.id}/${Date.now()}-capa.jpg`;
            await d.storage.from("publicar").upload(cc, cb, { contentType: "image/jpeg", upsert: true });
            midias.push({ url: d.storage.from("publicar").getPublicUrl(cc).data.publicUrl, caminho: cc, video: false, capa: true });
            const ca = `${t!.id}-${Date.now()}.jpg`;
            await d.storage.from("capas").upload(ca, cb, { contentType: "image/jpeg", upsert: true });
            await d.from("tarefas").update({ capa_url: d.storage.from("capas").getPublicUrl(ca).data.publicUrl }).eq("id", t!.id);
          }
          await d.from("publicacoes").insert({ tarefa_id: t!.id, cliente_id: cliente, tipo: "reels", midias, legenda, agendado_para: new Date(`${data}T${hora}:00-03:00`).toISOString(), criado_por: p.nome || p.email });
          await d.from("tarefas").update({ etapa: "agendado", aprovado_em: new Date().toISOString(), aprovado_por: "Rhema" }).eq("id", t!.id);
          item.programado = `${data} ${hora}`;
        }
      } else if (programar) item.programado = c?.instagram_id ? "sem vídeo" : "Instagram do cliente não está ligado";
      resumo.push(item);
    } catch (e: any) {
      resumo.push({ data, erro: e.message });
    }
  }
  return NextResponse.json({ ok: true, cliente: c?.nome, instagram: !!c?.instagram_id, resumo });
}
