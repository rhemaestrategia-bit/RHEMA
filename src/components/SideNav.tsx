"use client";
import { usePathname } from "next/navigation";
import { CalendarDays, Clapperboard, Users, CalendarClock, Target, Wallet, UserCog, Package, Settings, Scissors, LogOut } from "lucide-react";

const GRUPOS = [
  { nome: "Dia a dia", itens: [
    { href: "/painel", nome: "Minha semana", Icon: CalendarDays },
    { href: "/painel/producao", nome: "Produção", Icon: Clapperboard },
    { href: "/painel/agenda", nome: "Agenda", Icon: CalendarClock },
  ] },
  { nome: "Clientes e vendas", itens: [
    { href: "/painel/clientes", nome: "Clientes e contratos", Icon: Users },
    { href: "/painel/crm", nome: "CRM e metas", Icon: Target },
  ] },
  { nome: "Gestão", itens: [
    { href: "/painel/financeiro", nome: "Financeiro", Icon: Wallet },
    { href: "/painel/financeiro/equipe", nome: "Equipe e pagamentos", Icon: UserCog, sub: true },
    { href: "/painel/catalogo", nome: "Catálogo de serviços", Icon: Package },
    { href: "/painel/config", nome: "Configurações", Icon: Settings },
  ] },
];

export default function SideNav({ nome }: { nome: string }) {
  const p = usePathname();
  const ativo = (href: string) => (href === "/painel" ? p === href : p === href || (p.startsWith(href + "/") && !GRUPOS.flatMap((g) => g.itens).some((i) => i.href !== href && i.href.startsWith(href) && p.startsWith(i.href))));
  return (
    <nav className="side" aria-label="Menu">
      <div className="logo"><i aria-hidden="true">R</i>Rhema</div>
      {GRUPOS.map((g) => (
        <div key={g.nome} style={{ display: "contents" }}>
          <span className="grupo">{g.nome}</span>
          {g.itens.map(({ href, nome: n, Icon, sub }) => (
            <a key={href} href={href} className={`${ativo(href) ? "on" : ""} ${sub ? "sub" : ""}`} aria-current={ativo(href) ? "page" : undefined}>
              {!sub && <Icon aria-hidden="true" />}{n}
            </a>
          ))}
        </div>
      ))}
      <span className="grupo">Edição</span>
      <a href="/editor" className={p.startsWith("/editor") ? "on" : ""}><Scissors aria-hidden="true" />Minhas tarefas</a>
      <div style={{ flex: 1, minHeight: 24 }} />
      <span className="muted" style={{ padding: "8px 12px" }}>{nome}</span>
      <a href="/sair"><LogOut aria-hidden="true" />Sair</a>
    </nav>
  );
}
