"use client";
import { useEffect, useState } from "react";
import MarcaRhema from "./MarcaRhema";
import { usePathname } from "next/navigation";
import { RefreshCw, MoreHorizontal, X } from "lucide-react";
import { LayoutDashboard, CalendarDays, Clapperboard, Users, CalendarClock, Target, Wallet, Settings, LogOut, BarChart3 } from "lucide-react";

const ITENS = [
  { href: "/painel/geral", nome: "Visão geral", curto: "Geral", Icon: LayoutDashboard },
  { href: "/painel", nome: "Entregas", curto: "Entregas", Icon: CalendarDays },
  { href: "/painel/producao", nome: "Produção", curto: "Produção", Icon: Clapperboard },
  { href: "/painel/agenda", nome: "Agenda", curto: "Agenda", Icon: CalendarClock },
  { sep: true },
  { href: "/painel/clientes", nome: "Clientes", Icon: Users },
  { href: "/painel/metricas", nome: "Métricas", Icon: BarChart3 },
  { href: "/painel/crm", nome: "CRM e metas", Icon: Target },
  { href: "/painel/financeiro", nome: "Financeiro", Icon: Wallet },
  { sep: true },
  { href: "/painel/config", nome: "Configurações", Icon: Settings },
] as const;
type Item = { href: string; nome: string; curto?: string; Icon: any };
const LINKS = ITENS.filter((x) => !("sep" in x)) as unknown as Item[];
const BARRA = LINKS.slice(0, 4);
const MAIS = LINKS.slice(4);

export default function SideNav({ nome, foto }: { nome: string; foto?: string | null; logo?: string | null }) {
  const p = usePathname();
  const [aberto, setAberto] = useState(false);
  useEffect(() => setAberto(false), [p]);
  const ativo = (href: string) => (href === "/painel" ? p === href : p === href || p.startsWith(href + "/") || (href === "/painel/producao" && p.startsWith("/painel/tarefas")) || (href === "/painel/config" && p.startsWith("/painel/catalogo")));
  const maisAtivo = MAIS.some((x) => ativo(x.href));
  return (
    <>
      {/* Computador: menu lateral */}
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
        <a href="/painel/config/equipe" className="quem-foto" title="Sua foto e dados">{foto ? <img src={foto} alt="" /> : <i>{nome.slice(0, 2).toUpperCase()}</i>}<span className="rotulo">{nome}</span></a>
        <a href="/sair"><LogOut aria-hidden="true" /><span className="rotulo">Sair</span></a>
      </nav>

      {/* Celular: topo com a marca + barra embaixo */}
      <header className="topo-mob">
        <MarcaRhema tamanho={18} icone={24} />
        <button type="button" className="recarregar" aria-label="Recarregar a página" onClick={() => location.reload()}><RefreshCw size={16} /></button>
      </header>
      <nav className="barra-mob" aria-label="Menu">
        {BARRA.map((it) => (
          <a key={it.href} href={it.href} className={ativo(it.href) ? "on" : ""} aria-current={ativo(it.href) ? "page" : undefined}>
            <it.Icon aria-hidden="true" />{it.curto}
          </a>
        ))}
        <button type="button" className={maisAtivo || aberto ? "on" : ""} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
          {aberto ? <X aria-hidden="true" /> : <MoreHorizontal aria-hidden="true" />}Mais
        </button>
      </nav>
      {aberto && (
        <>
          <div className="mais-fundo" onClick={() => setAberto(false)} />
          <div className="mais-folha" role="dialog" aria-label="Mais opções">
            {MAIS.map((it) => (
              <a key={it.href} href={it.href} className={ativo(it.href) ? "on" : ""}><it.Icon aria-hidden="true" />{it.nome}</a>
            ))}
            <div className="mais-sep" />
            <span className="mais-quem row" style={{ gap: 8 }}>{foto && <img src={foto} alt="" className="mini-foto" />}{nome}</span>
            <a href="/sair"><LogOut aria-hidden="true" />Sair</a>
          </div>
        </>
      )}
    </>
  );
}
