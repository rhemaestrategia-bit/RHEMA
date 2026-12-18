import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const MENU = [
  ["/painel", "Minha semana"],
  ["/painel/producao", "Produção"],
  ["/painel/clientes", "Clientes e contratos"],
  ["/painel/agenda", "Agenda"],
  ["/painel/crm", "CRM e metas"],
  ["/painel/financeiro", "Financeiro"],
  ["/painel/financeiro/equipe", "Equipe e pagamentos", "sub"],
  ["/painel/catalogo", "Catálogo de serviços"],
  ["/painel/config", "Configurações"],
];

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const p = await requireAdmin();
  return (
    <div className="shell">
      <nav className="side" aria-label="Menu">
        <div className="logo">Rhema</div>
        {MENU.map(([href, nome, cls]) => (
          <a key={href} href={href} className={cls || ""}>{nome}</a>
        ))}
        <a href="/editor">Minhas tarefas (editor)</a>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: "#dccdee", padding: "10px" }}>{p.nome || p.email}</span>
        <a href="/sair">Sair</a>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
