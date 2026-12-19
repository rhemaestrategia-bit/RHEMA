"use client";
import { useRef, useState } from "react";
import { enderecoDeEnvio, agendarPublicacao } from "@/app/painel/actions-publicar";
import { Upload, CalendarClock } from "lucide-react";

type Midia = { url: string; caminho: string; video: boolean };

function enviar(url: string, arq: File, progresso: (p: number) => void) {
  return new Promise<void>((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", arq.type || "application/octet-stream");
    if (!url.includes("r2.cloudflarestorage.com")) x.setRequestHeader("x-upsert", "true");
    x.upload.onprogress = (e) => e.lengthComputable && progresso(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? ok() : falha(new Error(`Falha no envio (${x.status})`)));
    x.onerror = () => falha(new Error("Sem conexão no envio"));
    x.send(arq);
  });
}

export default function ProgramarPost({ tarefaId, legenda, dataSugerida, formato }: { tarefaId: string; legenda: string; dataSugerida?: string | null; formato?: string | null }) {
  const f = (formato || "").toLowerCase();
  const [tipo, setTipo] = useState(f.includes("carrossel") ? "carrossel" : f.includes("story") ? "story" : f.includes("foto") ? "foto" : "reels");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [midias, setMidias] = useState<Midia[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const pronto = useRef(false);
  const hoje = new Date().toISOString().slice(0, 10);

  async function aoEnviar(e: React.FormEvent<HTMLFormElement>) {
    if (pronto.current) return; // segunda passada: deixa o formulário ir para o servidor
    e.preventDefault();
    setErro("");
    if (!arquivos.length) return setErro("Escolha o arquivo final do post.");
    if (tipo !== "carrossel" && arquivos.length > 1) return setErro("Para mais de um arquivo, escolha Carrossel.");
    const grande = arquivos.find((a) => a.size > 1024 * 1024 * 1024);
    if (grande) return setErro(`"${grande.name}" passa de 1 GB. Exporte o vídeo em 1080p para ficar mais leve.`);
    try {
      const out: Midia[] = [];
      for (let i = 0; i < arquivos.length; i++) {
        const a = arquivos[i];
        const dest = await enderecoDeEnvio(tarefaId, a.name, a.type || "application/octet-stream", a.size);
        await enviar(dest.url, a, (p) => setProgresso((i + p) / arquivos.length));
        out.push({ url: dest.publica, caminho: dest.caminho, video: a.type.startsWith("video") });
      }
      setMidias(out);
      setProgresso(1);
      pronto.current = true;
      setTimeout(() => form.current?.requestSubmit(), 50);
    } catch (err: any) {
      setErro(err.message);
      setProgresso(null);
    }
  }

  return (
    <form ref={form} action={agendarPublicacao} onSubmit={aoEnviar} className="form">
      <input type="hidden" name="tarefa_id" value={tarefaId} />
      <input type="hidden" name="midias" value={JSON.stringify(midias)} />
      <label>Formato
        <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="reels">Reels (vídeo)</option><option value="foto">Foto no feed</option><option value="carrossel">Carrossel</option><option value="story">Story</option>
        </select>
      </label>
      <label>Dia<input type="date" name="data" required min={hoje} defaultValue={dataSugerida && dataSugerida >= hoje ? dataSugerida : hoje} /></label>
      <label>Horário<input type="time" name="hora" required defaultValue="18:00" /></label>
      <label className="wide">Arquivo final{tipo === "carrossel" ? " (até 10, na ordem)" : ""}
        <input type="file" multiple={tipo === "carrossel"} accept={tipo === "foto" ? "image/jpeg,image/png" : tipo === "reels" ? "video/mp4,video/quicktime" : "image/*,video/mp4,video/quicktime"} onChange={(e) => setArquivos([...(e.target.files || [])])} />
      </label>
      {tipo !== "story" && <label className="wide">Legenda<textarea name="legenda" rows={5} defaultValue={legenda} maxLength={2200} /></label>}
      {progresso != null && <div className="wide stack" style={{ gap: 4 }}><div className="bar"><div style={{ width: `${Math.round(progresso * 100)}%` }} /></div><span className="apagado">{progresso < 1 ? `Enviando ${Math.round(progresso * 100)}%` : "Arquivo enviado, salvando..."}</span></div>}
      {erro && <p className="erro wide">{erro}</p>}
      <button className="btn wide" disabled={progresso != null && progresso < 1}>{progresso != null && progresso < 1 ? <><Upload />Enviando...</> : <><CalendarClock />Programar publicação</>}</button>
    </form>
  );
}
