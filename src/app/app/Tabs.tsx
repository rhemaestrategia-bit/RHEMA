"use client";
import { usePathname } from "next/navigation";
import { Home, CheckCircle2, LayoutGrid, Wallet, BarChart3, FileText } from "lucide-react";

const TODAS = {
  inicio: { href: "/app", nome: "Início", Icon: Home },
  feed: { href: "/app/feed", nome: "Cronograma", Icon: LayoutGrid },
  aprovar: { href: "/app/aprovacoes", nome: "Aprovar", Icon: CheckCircle2 },
  resultados: { href: "/app/resultados", nome: "Resultados", Icon: BarChart3 },
  contrato: { href: "/app/contrato", nome: "Contrato", Icon: FileText },
  financeiro: { href: "/app/financeiro", nome: "Financeiro", Icon: Wallet },
};

/** Agência parceira só tem produção: sem a aba Cronograma (o cronograma dela fica no Início). O contrato abre pelo Início. */
export default function Tabs({ parceira }: { parceira?: boolean }) {
  const p = usePathname();
  const abas = parceira ? [TODAS.inicio, TODAS.aprovar, TODAS.resultados, TODAS.financeiro] : [TODAS.inicio, TODAS.feed, TODAS.aprovar, TODAS.resultados, TODAS.financeiro];
  const ativa = (href: string) => p === href;
  return (
    <div className="tabs">
      <nav aria-label="Abas">
        {abas.map(({ href, nome, Icon }) => (
          <a key={href} href={href} className={ativa(href) ? "on" : ""} aria-current={ativa(href) ? "page" : undefined}>
            <Icon aria-hidden="true" />{nome}
          </a>
        ))}
      </nav>
    </div>
  );
}
