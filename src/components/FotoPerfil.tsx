"use client";
import { useRef } from "react";
import { Camera } from "lucide-react";

/** Foto redonda: clica, escolhe a imagem e já envia. */
export default function FotoPerfil({ action, campos, children, titulo = "Trocar foto" }: { action: (fd: FormData) => void | Promise<void>; campos?: Record<string, string>; children: React.ReactNode; titulo?: string }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action} className="foto-perfil">
      {Object.entries(campos || {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label title={titulo} aria-label={titulo}>
        {children}
        <span className="foto-cam"><Camera /></span>
        <input type="file" name="logo" accept="image/*" hidden onChange={(e) => { if (e.currentTarget.files?.length) form.current?.requestSubmit(); }} />
      </label>
    </form>
  );
}
