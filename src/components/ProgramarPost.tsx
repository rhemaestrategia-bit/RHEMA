"use client";
import { useRef, useState } from "react";
import { enderecoDeEnvio, agendarPublicacao } from "@/app/painel/actions-publicar";
import { Upload, CalendarClock, FolderInput } from "lucide-react";

type Midia = { url: string; caminho: string; video: boolean; capa?: boolean };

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

/** O Instagram só aceita foto em JPG: PNG e outros viram JPG aqui no navegador. */
async function paraJpeg(a: File): Promise<File> {
  if (!a.type.startsWith("image/") || a.type === "image/jpeg") return a;
  const img = await createImageBitmap(a);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.95));
  return new File([blob], a.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

const idDaPasta = (u?: string | null) => (u || "").match(/folders\/([\w-]+)/)?.[1] || null;

function carregarPicker(): Promise<any> {
  return new Promise((ok, falha) => {
    const w = window as any;
    if (w.google?.picker) return ok(w.google.picker);
    const s = document.createElement("script");
    s.src = "https://apis.google.com/js/api.js";
    s.onload = () => w.gapi.load("picker", { callback: () => ok(w.google.picker), onerror: falha });
    s.onerror = () => falha(new Error("Não deu para abrir o Drive"));
    document.head.appendChild(s);
  });
}

export default function ProgramarPost({ tarefaId, legenda, dataSugerida, formato, pastaExportar }: { tarefaId: string; legenda: string; dataSugerida?: string | null; formato?: string | null; pastaExportar?: string | null }) {
  const f = (formato || "").toLowerCase();
  const [tipo, setTipo] = useState(f.includes("carrossel") ? "carrossel" : f.includes("story") ? "story" : f.includes("foto") ? "foto" : "reels");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [capa, setCapa] = useState<File | null>(null);
  const [texto, setTexto] = useState(legenda);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [midias, setMidias] = useState<Midia[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const pronto = useRef(false);
  const hoje = new Date().toISOString().slice(0, 10);

  const [baixando, setBaixando] = useState<string | null>(null);

  /** Abre o seletor do Google já na pasta Exportação; o arquivo escolhido é baixado aqui e enviado como se fosse do computador. */
  async function escolherDoDrive() {
    setErro("");
    try {
      const r = await fetch("/api/google/token", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro === "google" ? "Conecte o Google em Configurações → Integrações." : "Sem acesso ao Drive.");
      const picker = await carregarPicker();
      const vista = new picker.DocsView(picker.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(picker.DocsViewMode.LIST);
      const pasta = idDaPasta(pastaExportar);
      if (pasta) vista.setParent(pasta);
      const b = new picker.PickerBuilder().addView(vista).setOAuthToken(j.token).setAppId(j.app).setLocale("pt-BR").setTitle(tipo === "story" ? "Escolha os stories do dia (na ordem)" : tipo === "reels" ? "Escolha o vídeo (e, se quiser, a capa e a descrição .txt)" : "Escolha o arquivo final")
        .setCallback(async (dados: any) => {
          if (dados.action !== picker.Action.PICKED) return;
          const docs = [...(dados.docs || [])].sort((a: any, b: any) => (tipo === "story" ? String(a.name).localeCompare(String(b.name), "pt-BR", { numeric: true }) : 0));
          const out: File[] = [];
          for (let i = 0; i < docs.length; i++) {
            const doc = docs[i];
            setBaixando(`Baixando do Drive ${i + 1}/${docs.length}: ${doc.name}`);
            const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${doc.id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${j.token}` } });
            if (!resp.ok) throw new Error(`Não deu para baixar "${doc.name}" do Drive (${resp.status}).`);
            const blob = await resp.blob();
            out.push(new File([blob], doc.name, { type: doc.mimeType || blob.type }));
          }
          setBaixando(null);
          // .txt vira a legenda; no Reels, a imagem junto do vídeo vira a capa
          const txt = out.find((f) => !f.name.startsWith(".") && (f.name.toLowerCase().endsWith(".txt") || f.type === "text/plain"));
          if (txt) setTexto((await txt.text()).trim().slice(0, 2200));
          let resto = out.filter((f) => f !== txt && !f.name.startsWith("."));
          if (tipo === "reels" && resto.some((f) => f.type.startsWith("video"))) {
            const img = resto.find((f) => f.type.startsWith("image"));
            setCapa(img || null);
            resto = resto.filter((f) => f.type.startsWith("video"));
          }
          if (resto.length) setArquivos(resto);
        });
      if (j.chave) b.setDeveloperKey(j.chave);
      b.enableFeature(picker.Feature.MULTISELECT_ENABLED);
      b.build().setVisible(true);
    } catch (e: any) {
      setBaixando(null);
      setErro(e.message || "Não deu para abrir o Drive");
    }
  }

  async function aoEnviar(e: React.FormEvent<HTMLFormElement>) {
    if (pronto.current) return; // segunda passada: deixa o formulário ir para o servidor
    e.preventDefault();
    setErro("");
    if (!arquivos.length) return setErro("Escolha o arquivo final do post.");
    if (tipo !== "carrossel" && tipo !== "story" && arquivos.length > 1) return setErro("Para mais de um arquivo, escolha Carrossel ou Story.");
    const grande = arquivos.find((a) => a.size > 1024 * 1024 * 1024);
    if (grande) return setErro(`"${grande.name}" passa de 1 GB. Exporte o vídeo em 1080p para ficar mais leve.`);
    try {
      const lista: File[] = [];
      for (const a of arquivos) lista.push(tipo === "reels" ? a : await paraJpeg(a));
      const out: Midia[] = [];
      for (let i = 0; i < lista.length; i++) {
        const a = lista[i];
        const dest = await enderecoDeEnvio(tarefaId, a.name, a.type || "application/octet-stream", a.size);
        await enviar(dest.url, a, (p) => setProgresso((i + p) / lista.length));
        out.push({ url: dest.publica, caminho: dest.caminho, video: a.type.startsWith("video") });
      }
      if (tipo === "reels" && capa) {
        const c = await paraJpeg(capa);
        const dest = await enderecoDeEnvio(tarefaId, c.name, c.type, c.size);
        await enviar(dest.url, c, () => {});
        out.push({ url: dest.publica, caminho: dest.caminho, video: false, capa: true } as Midia);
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
      <div className="wide stack" style={{ gap: 6 }}>
        <button type="button" className="btn sec" onClick={escolherDoDrive}><FolderInput size={16} />Escolher da pasta Exportação (Drive)</button>
        {baixando && <span className="apagado">{baixando}</span>}
        {!baixando && arquivos.length > 0 && <span className="apagado">Pronto para programar: {arquivos.map((a) => a.name).join(", ")}{capa ? ` · capa: ${capa.name}` : ""}</span>}
      </div>
      <label className="wide">Ou envie do computador{tipo === "carrossel" ? " (até 10, na ordem)" : tipo === "story" ? " (vários stories saem em sequência, 5 min um do outro)" : ""}
        <input type="file" multiple={tipo === "carrossel" || tipo === "story"} accept={tipo === "foto" ? "image/jpeg,image/png" : tipo === "reels" ? "video/mp4,video/quicktime" : "image/*,video/mp4,video/quicktime"} onChange={(e) => setArquivos([...(e.target.files || [])])} />
      </label>
      {tipo !== "story" && <label className="wide">Legenda<textarea name="legenda" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2200} /></label>}
      {progresso != null && <div className="wide stack" style={{ gap: 4 }}><div className="bar"><div style={{ width: `${Math.round(progresso * 100)}%` }} /></div><span className="apagado">{progresso < 1 ? `Enviando ${Math.round(progresso * 100)}%` : "Arquivo enviado, salvando..."}</span></div>}
      {erro && <p className="erro wide">{erro}</p>}
      <button className="btn wide" disabled={progresso != null && progresso < 1}>{progresso != null && progresso < 1 ? <><Upload />Enviando...</> : <><CalendarClock />Programar publicação</>}</button>
    </form>
  );
}
