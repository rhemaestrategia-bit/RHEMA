"use client";
import { useEffect, useState } from "react";
import { Smartphone, Bell, CheckCircle2, Share, MoreVertical, PlusSquare } from "lucide-react";
import AtivarNotificacoes from "./Notificacoes";

type Sist = "ios" | "android" | "outro";

/** Passo a passo de instalar o app na tela do celular e ativar as notificações, já no sistema do aparelho. */
export default function GuiaApp() {
  const [sist, setSist] = useState<Sist>("outro");
  const [instalado, setInstalado] = useState(false);
  const [aba, setAba] = useState<Sist>("ios");
  useEffect(() => {
    const ua = navigator.userAgent;
    const s: Sist = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(ua) ? "android" : "outro";
    setSist(s); setAba(s === "outro" ? "ios" : s);
    setInstalado(window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
  }, []);

  return (
    <section className="card guia">
      <h2 className="row" style={{ gap: 8, margin: 0 }}><Smartphone size={18} />Instalar o app e receber avisos</h2>
      {instalado ? (
        <p className="ct-aceito"><CheckCircle2 size={16} /> O app já está instalado neste celular.</p>
      ) : (
        <>
          {sist === "outro" && (
            <div className="chips" role="tablist">
              <button type="button" className={`chip sem-av ${aba === "ios" ? "on" : ""}`} onClick={() => setAba("ios")}>iPhone</button>
              <button type="button" className={`chip sem-av ${aba === "android" ? "on" : ""}`} onClick={() => setAba("android")}>Android</button>
            </div>
          )}
          <ol className="guia-passos">
            {aba === "ios" ? (
              <>
                <li><span className="num">1</span><span>Abra este link no <b>Safari</b>.</span></li>
                <li><span className="num">2</span><span>Toque em <b>Compartilhar</b> <Share size={14} /> na barra de baixo.</span></li>
                <li><span className="num">3</span><span>Escolha <b>Adicionar à Tela de Início</b> <PlusSquare size={14} /> e toque em Adicionar.</span></li>
                <li><span className="num">4</span><span>Abra a Rhema pelo ícone novo na tela.</span></li>
              </>
            ) : (
              <>
                <li><span className="num">1</span><span>Abra este link no <b>Chrome</b>.</span></li>
                <li><span className="num">2</span><span>Toque nos <b>três pontinhos</b> <MoreVertical size={14} /> no canto de cima.</span></li>
                <li><span className="num">3</span><span>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</span></li>
                <li><span className="num">4</span><span>Abra a Rhema pelo ícone novo na tela.</span></li>
              </>
            )}
          </ol>
        </>
      )}
      <div className="guia-notif">
        <b className="row" style={{ gap: 8 }}><Bell size={16} />Notificações</b>
        <p className="apagado" style={{ margin: 0, fontSize: 13 }}>Você recebe aviso quando tem post para aprovar, gravação chegando e o relatório do mês.{aba === "ios" && !instalado ? " No iPhone, elas só funcionam depois de instalar o app." : ""}</p>
        <AtivarNotificacoes />
      </div>
    </section>
  );
}
