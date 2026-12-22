import { NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { filhosDaPasta, baixarArquivo } from "@/lib/google";

export const maxDuration = 300;

const PASTA = "application/vnd.google-apps.folder";
const num = (s: string) => Number((s.match(/\d+/) || ["0"])[0]);

/** n-ésima segunda-feira do mês e a quarta da mesma semana. */
function diasDaSemana(mes: string, semana: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + (semana - 1) * 7);
  const seg = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 2);
  return [seg, d.toISOString().slice(0, 10)];
}

/**
 * Programa os stories de um mês a partir da pasta do Drive (semana-N / dia-1 = segunda, dia-2 = quarta).
 * Uso: /api/stories-lote?cliente=<id>&pasta=<id da pasta do mês>&mes=2027-02&hora=12:00
 * Não repete: dia que já tem stories programados é pulado.
 */
export async function GET(req: Request) {
  const p = await requireAdmin();
  const u = new URL(req.url);
  const cliente = u.searchParams.get("cliente")!, pasta = u.searchParams.get("pasta")!, mes = u.searchParams.get("mes")!;
  const hora = u.searchParams.get("hora") || "12:00";
  if (!cliente || !pasta || !/^\d{4}-\d{2}$/.test(mes)) return NextResponse.json({ ok: false, erro: "Faltou cliente, pasta ou mês" }, { status: 400 });
  const d = db();
  const { data: modelo } = await d.from("tarefas").select("marca_id").eq("cliente_id", cliente).not("marca_id", "is", null).limit(1).maybeSingle();
  const resumo: any[] = [];
  try {
    const semanas = (await filhosDaPasta(pasta)).filter((f) => f.mimeType === PASTA && /semana/i.test(f.name)).sort((x, y) => num(x.name) - num(y.name));
    if (!semanas.length) throw new Error("Não achei as pastas semana-1, semana-2... Se elas existem, reconecte o Google em Configurações → Integrações para liberar a leitura do Drive.");
    for (const s of semanas) {
      const dias = (await filhosDaPasta(s.id)).filter((f) => f.mimeType === PASTA && /dia/i.test(f.name)).sort((x, y) => num(x.name) - num(y.name));
      const datas = diasDaSemana(mes, num(s.name));
      for (const dia of dias) {
        const data = datas[num(dia.name) - 1];
        if (!data) { resumo.push({ pasta: `${s.name}/${dia.name}`, pulado: "sem dia correspondente" }); continue; }
        const titulo = `Stories · ${data.slice(8, 10)}/${data.slice(5, 7)}`;
        const link = `https://drive.google.com/drive/folders/${dia.id}`;
        let { data: t } = await d.from("tarefas").select("id").eq("cliente_id", cliente).eq("formato", "Story").eq("data_publicacao", data).maybeSingle();
        if (!t) {
          const r = await d.from("tarefas").insert({ cliente_id: cliente, marca_id: modelo?.marca_id || null, titulo, formato: "Story", redes: "Instagram", data_publicacao: data, etapa: "revisao", pasta_exportar: link }).select("id").single();
          t = r.data;
        }
        const { count } = await d.from("publicacoes").select("id", { count: "exact", head: true }).eq("tarefa_id", t!.id).in("status", ["agendado", "processando", "publicado"]);
        if (count) { resumo.push({ data, pulado: "já programado" }); continue; }
        const imgs = (await filhosDaPasta(dia.id)).filter((f) => /^image\//.test(f.mimeType) || /^video\//.test(f.mimeType)).sort((x, y) => x.name.localeCompare(y.name, "pt-BR", { numeric: true }));
        const inicio = new Date(`${data}T${hora}:00-03:00`).getTime();
        const linhas: any[] = [];
        for (let i = 0; i < imgs.length; i++) {
          const f = imgs[i];
          const bruto = await baixarArquivo(f.id);
          const video = f.mimeType.startsWith("video/");
          const corpo = video ? bruto : await sharp(bruto).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
          const caminho = `${t!.id}/${Date.now()}-${i}.${video ? "mp4" : "jpg"}`;
          const up = await d.storage.from("publicar").upload(caminho, corpo, { contentType: video ? f.mimeType : "image/jpeg", upsert: true });
          if (up.error) throw new Error(up.error.message);
          const url = d.storage.from("publicar").getPublicUrl(caminho).data.publicUrl;
          linhas.push({ tarefa_id: t!.id, cliente_id: cliente, tipo: "story", midias: [{ url, caminho, video }], legenda: "", agendado_para: new Date(inicio + i * 5 * 60000).toISOString(), criado_por: p.nome || p.email });
        }
        if (linhas.length) {
          await d.from("publicacoes").insert(linhas);
          await d.from("tarefas").update({ etapa: "agendado", pasta_exportar: link, aprovado_em: new Date().toISOString(), aprovado_por: "Rhema" }).eq("id", t!.id);
        }
        resumo.push({ data, stories: linhas.length, arquivos: imgs.map((f) => f.name) });
      }
    }
    return NextResponse.json({ ok: true, mes, resumo });
  } catch (e: any) {
    return NextResponse.json({ ok: false, erro: e.message, feito: resumo }, { status: 500 });
  }
}
