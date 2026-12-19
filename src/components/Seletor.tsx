import Avatar from "@/components/Avatar";
import { ChevronDown, Check } from "lucide-react";

type Cli = { id: string; nome: string; cor?: string | null; logo_url?: string | null };

/** Botão "Cliente ▾" que abre a lista com logos. Sem JavaScript: funciona com <details>. */
export default function Seletor({ clientes, atual, href, rotuloTodos = "Todos os clientes" }: { clientes: Cli[]; atual?: string | null; href: (id?: string) => string; rotuloTodos?: string }) {
  const sel = clientes.find((c) => c.id === atual);
  return (
    <details className="seletor">
      <summary>
        {sel ? <><Avatar c={sel} size={24} /><span>{sel.nome}</span></> : <span>Cliente</span>}
        <ChevronDown size={16} />
      </summary>
      <div className="menu" role="menu">
        <a href={href(undefined)} className={!sel ? "on" : ""} role="menuitem"><span className="avatar ini" style={{ width: 24, height: 24, fontSize: 10, ["--c" as any]: "#c9a6f5" }}>★</span>{rotuloTodos}{!sel && <Check size={15} />}</a>
        {clientes.map((c) => (
          <a key={c.id} href={href(c.id)} className={c.id === atual ? "on" : ""} role="menuitem"><Avatar c={c} size={24} />{c.nome}{c.id === atual && <Check size={15} />}</a>
        ))}
      </div>
    </details>
  );
}
