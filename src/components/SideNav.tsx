"use client";
import MarcaRhema from "./MarcaRhema";
import { usePathname } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { LayoutDashboard, CalendarDays, Clapperboard, Users, CalendarClock, Target, Wallet, Settings, LogOut, BarChart3 } from "lucide-react";

const ITENS = [
  { href: "/painel/geral", nome: "Visão geral", Icon: LayoutDashboard },
  { href: "/painel", nome: "Entregas", Icon: CalendarDays },
  { href: "/painel/producao", nome: "Produção", Icon: Clapperboard },
  { href: "/painel/agenda", nome: "Agenda", Icon: CalendarClock },
  { sep: true },
  { href: "/painel/clientes", nome: "Clientes", Icon: Users },
  { href: "/painel/metricas", nome: "Métricas", Icon: BarChart3 },
  { href: "/painel/crm", nome: "CRM e metas", Icon: Target },
  { href: "/painel/financeiro", nome: "Financeiro", Icon: Wallet },
  { sep: true },
  { href: "/painel/config", nome: "Configurações", Icon: Settings },
] as const;

export default function SideNav({ nome, logo }: { nome: string; logo?: string | null }) {
  const p = usePathname();
  const ativo = (href: string) => (href === "/painel" ? p === href : p === href || p.startsWith(href + "/") || (href === "/painel/producao" && p.startsWith("/painel/tarefas")) || (href === "/painel/config" && p.startsWith("/painel/catalogo")));
  return (
    <nav className="side" aria-label="Menu">
      <div className="logo"><MarcaRhema tamanho={22} icone={30} /></div>
      {ITENS.map((it, i) =>
        "sep" in it ? <div key={i} className="sep" /> : (
          <a key={it.href} href={it.href} className={ativo(it.href) ? "on" : ""} aria-current={ativo(it.href) ? "page" : undefined}>
            <it.Icon aria-hidden="true" /><span className="rotulo">{it.nome}</span>
          </a>
        )
      )}
      <div style={{ flex: 1, minHeight: 20 }} />
      <button type="button" className="side-recarregar" onClick={() => location.reload()}><RefreshCw aria-hidden="true" /><span className="rotulo">Recarregar</span></button>
      <span className="quem">{nome}</span>
      <a href="/sair"><LogOut aria-hidden="true" /><span className="rotulo">Sair</span></a>
    </nav>
  );
}
