"use client";
import { usePathname } from "next/navigation";
import { Home, CheckCircle2, Wallet, BarChart3 } from "lucide-react";

/** O cliente precisa de quatro coisas: cronograma (no Início), aprovar, métricas e pagamento. */
const ABAS = [
  { href: "/app", nome: "Início", Icon: Home },
  { href: "/app/aprovacoes", nome: "Aprovar", Icon: CheckCircle2 },
  { href: "/app/resultados", nome: "Métricas", Icon: BarChart3 },
  { href: "/app/financeiro", nome: "Pagamento", Icon: Wallet },
];

export default function Tabs(_: { parceira?: boolean }) {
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
