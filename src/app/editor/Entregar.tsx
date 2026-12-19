"use client";
import { useState } from "react";
import { entregarEdicao } from "./actions";

/** Botão "Marcar como editado": abre o campo do link do vídeo final (só aceita Google Drive). */
export default function Entregar({ id, link }: { id: string; link?: string | null }) {
  const [aberto, setAberto] = useState(false);
  const [url, setUrl] = useState(link || "");
  const [erro, setErro] = useState("");
  if (!aberto) return <button className="btn sm" style={{ width: "100%" }} onClick={() => setAberto(true)}>✓ Marcar como editado</button>;
  return (
    <form action={entregarEdicao} className="stack" style={{ gap: 6 }} onSubmit={(e) => {
      const v = url.trim();
      if (!v) { e.preventDefault(); setErro("Cole o link do vídeo final"); return; }
      if (!/^https:\/\/(drive|docs)\.google\.com\//.test(v)) { e.preventDefault(); setErro("O link precisa ser do Google Drive"); }
    }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="pronto" value="1" />
      <label style={{ fontSize: 12 }}>Link do vídeo final no Drive
        <input name="arquivo_url" value={url} onChange={(e) => { setUrl(e.target.value); setErro(""); }} placeholder="https://drive.google.com/file/d/..." autoFocus />
      </label>
      {erro && <span className="erro" style={{ fontSize: 12 }}>{erro}</span>}
      <input name="nota" placeholder="Comentário (opcional)" />
      <div className="row" style={{ gap: 6 }}>
        <button className="btn sm">Enviar para revisão</button>
        <button type="button" className="btn sec sm" onClick={() => setAberto(false)}>Cancelar</button>
      </div>
    </form>
  );
}
