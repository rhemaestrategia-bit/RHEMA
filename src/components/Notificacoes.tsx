"use client";
import { useEffect, useState } from "react";
import { chavePublica, salvarInscricao } from "@/app/notificacoes-actions";

type Estado = "carregando" | "sem-suporte" | "instalar-primeiro" | "bloqueado" | "desligado" | "ativo";

const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const instalado = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;

function bytes(base64: string) {
  const p = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
}

// Registra o service worker e mostra o botão para ativar notificações
export default function AtivarNotificacoes({ compacto = false }: { compacto?: boolean }) {
  const [estado, setEstado] = useState<Estado>("carregando");

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator)) return setEstado("sem-suporte");
      await navigator.serviceWorker.register("/sw.js").catch(() => null);
      if (ehIOS() && !instalado()) return setEstado("instalar-primeiro");
      if (!("PushManager" in window) || !("Notification" in window)) return setEstado("sem-suporte");
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setEstado(sub && Notification.permission === "granted" ? "ativo" : "desligado");
    })();
  }, []);

  async function ativar() {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setEstado(perm === "denied" ? "bloqueado" : "desligado");
      const chave = await chavePublica();
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) }));
      const j = sub.toJSON() as any;
      await salvarInscricao({ endpoint: sub.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } });
      setEstado("ativo");
    } catch {
      setEstado("desligado");
    }
  }

  if (estado === "carregando" || estado === "sem-suporte") return null;
  if (estado === "ativo") return compacto ? null : <p className="muted">🔔 Notificações ativadas neste aparelho.</p>;
  if (estado === "instalar-primeiro")
    return (
      <div className="card">
        <b>Receba os avisos no celular</b>
        <p className="muted">No iPhone, toque em Compartilhar ⬆️ e em "Adicionar à Tela de Início". Depois abra a Rhema pelo ícone e ative as notificações.</p>
      </div>
    );
  if (estado === "bloqueado")
    return compacto ? null : <p className="muted">As notificações estão bloqueadas. Libere nas configurações do navegador.</p>;
  return (
    <button className="btn full" onClick={ativar}>🔔 Ativar notificações neste aparelho</button>
  );
}
