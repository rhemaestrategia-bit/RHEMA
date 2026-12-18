"use client";
import { usePathname } from "next/navigation";

const ABAS = [
  ["/app", "Início"],
  ["/app/agenda", "Agenda"],
  ["/app/financeiro", "Financeiro"],
];

export default function Tabs() {
  const p = usePathname();
  return (
    <div className="tabs">
      <nav aria-label="Abas">
        {ABAS.map(([href, nome]) => (
          <a key={href} href={href} className={p === href ? "on" : ""}>{nome}</a>
        ))}
      </nav>
    </div>
  );
}
