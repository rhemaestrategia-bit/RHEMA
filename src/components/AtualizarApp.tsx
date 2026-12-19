"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";

async function recarregar() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
  } catch {}
  location.reload();
}

/** Avisa quando sai uma versão nova da plataforma e atualiza com um toque. */
export default function AtualizarApp({ versao }: { versao: string }) {
  const [nova, setNova] = useState(false);
  useEffect(() => {
    let parado = false;
    const checar = async () => {
      try {
        const r = await fetch("/api/versao", { cache: "no-store" });
        const { v } = await r.json();
        if (!parado && v && versao && v !== versao) setNova(true);
      } catch {}
    };
    const t = setInterval(checar, 5 * 60 * 1000);
    const vis = () => { if (document.visibilityState === "visible") checar(); };
    document.addEventListener("visibilitychange", vis);
    checar();
    return () => { parado = true; clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [versao]);
  if (!nova) return null;
  return (
    <div className="nova-versao" role="status">
      <Sparkles size={18} />
      <span><b>Nova versão disponível</b><small>Toque para atualizar o app</small></span>
      <button type="button" onClick={recarregar}>Atualizar</button>
    </div>
  );
}

/** Botão de recarregar a página (no app instalado não tem o botão do navegador). */
export function BotaoRecarregar({ rotulo }: { rotulo?: string }) {
  const [girando, setGirando] = useState(false);
  return (
    <button type="button" className={`recarregar ${rotulo ? "com-rotulo" : ""}`} aria-label="Recarregar a página" title="Recarregar a página" onClick={() => { setGirando(true); recarregar(); }}>
      <RefreshCw size={16} className={girando ? "gira" : ""} />{rotulo}
    </button>
  );
}
