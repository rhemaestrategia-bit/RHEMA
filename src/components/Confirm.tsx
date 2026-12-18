"use client";
import { Trash2 } from "lucide-react";

// Botão de envio que pede confirmação antes. Sem texto, vira o ícone de lixeira.
export default function Confirm({ label, msg = "Apagar? Isso não pode ser desfeito.", className, titulo = "Apagar" }: { label?: string; msg?: string; className?: string; titulo?: string }) {
  if (!label)
    return (
      <button className={className || "icone-btn perigo"} title={titulo} aria-label={titulo} onClick={(e) => { if (!confirm(msg)) e.preventDefault(); }}>
        <Trash2 />
      </button>
    );
  return (
    <button className={className || "btn sec sm"} onClick={(e) => { if (!confirm(msg)) e.preventDefault(); }}>
      {label}
    </button>
  );
}
