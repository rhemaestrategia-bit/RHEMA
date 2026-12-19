import { ChevronDown } from "lucide-react";

// Painel fechadinho: mostra só o título e um resumo; abre ao clicar
export default function Dobra({ titulo, icone, resumo, children, aberto }: { titulo: string; icone?: React.ReactNode; resumo?: React.ReactNode; children: React.ReactNode; aberto?: boolean }) {
  return (
    <details className="card dobra" open={aberto}>
      <summary className="card-cab">
        <h2>{icone && <span className="dobra-ic">{icone}</span>}{titulo}</h2>
        <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>{resumo}<ChevronDown size={18} className="seta" /></span>
      </summary>
      <div className="dobra-corpo">{children}</div>
    </details>
  );
}
