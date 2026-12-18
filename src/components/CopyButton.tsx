"use client";
import { useState } from "react";

export default function CopyButton({ text, label = "Copiar", className = "btn sec" }: { text: string; label?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        } catch {
          window.prompt("Copie:", text);
        }
      }}
    >
      {ok ? "Copiado ✓" : label}
    </button>
  );
}
