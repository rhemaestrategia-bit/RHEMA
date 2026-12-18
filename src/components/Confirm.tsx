"use client";

// Botão de envio que pede confirmação antes (para apagar)
export default function Confirm({ label = "Apagar", msg = "Tem certeza?", className = "btn sec sm" }: { label?: string; msg?: string; className?: string }) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(msg)) e.preventDefault(); }}>
      {label}
    </button>
  );
}
