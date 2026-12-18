"use client";
import { usePathname } from "next/navigation";
import { Home, CheckCircle2, LayoutGrid, Wallet, BarChart3 } from "lucide-react";

const ABAS = [
  { href: "/app", nome: "Início", Icon: Home },
  { href: "/app/feed", nome: "Feed", Icon: LayoutGrid },
  { href: "/app/aprovacoes", nome: "Aprovar", Icon: CheckCircle2 },
  { href: "/app/resultados", nome: "Resultados", Icon: BarChart3 },
  { href: "/app/financeiro", nome: "Financeiro", Icon: Wallet },
];

export default function Tabs() {
  const p = usePathname();
  return (
    <div className="tabs">
      <nav aria-label="Abas">
        {ABAS.map(({ href, nome, Icon }) => (
          <a key={href} href={href} className={p === href ? "on" : ""} aria-current={p === href ? "page" : undefined}>
            <Icon aria-hidden="true" />{nome}
          </a>
        ))}
      </nav>
    </div>
  );
}
