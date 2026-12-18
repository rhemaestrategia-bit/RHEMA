"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Botão que abre uma janela por cima da página. Fecha sozinha ao enviar o formulário. */
export default function Janela({ botao, titulo, children, className = "btn", abrir = false, aoFechar }: { botao: React.ReactNode; titulo: string; children: React.ReactNode; className?: string; abrir?: boolean; aoFechar?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (abrir) ref.current?.showModal(); }, [abrir]);
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>{botao}</button>
      <dialog ref={ref} className="janela" onClose={() => { if (aoFechar) window.history.replaceState(null, "", aoFechar); }} onSubmit={() => setTimeout(() => ref.current?.close(), 50)} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="jc"><h2>{titulo}</h2><button type="button" className="icone-btn" aria-label="Fechar" onClick={() => ref.current?.close()}><X /></button></div>
        <div className="jb">{children}</div>
      </dialog>
    </>
  );
}
