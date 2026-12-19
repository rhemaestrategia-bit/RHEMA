import { cancelarPublicacao, tentarDeNovo } from "@/app/painel/actions-publicar";
import Confirm from "@/components/Confirm";
import { ExternalLink, RotateCcw } from "lucide-react";

const ST: Record<string, [string, string]> = {
  agendado: ["Programado", "brand"], processando: ["Publicando…", "warn"], publicado: ["Publicado", "ok"], erro: ["Não publicou", "erro"], cancelado: ["Cancelado", ""],
};
const TIPO: Record<string, string> = { reels: "Reels", foto: "Foto", carrossel: "Carrossel", story: "Story" };

export default function ListaPublicacoes({ itens, volta, mostrarCliente = false }: { itens: any[]; volta: string; mostrarCliente?: boolean }) {
  if (!itens.length) return null;
  return (
    <div className="stack" style={{ gap: 0 }}>
      {itens.map((p) => {
        const [nome, cls] = ST[p.status] || [p.status, ""];
        return (
          <div key={p.id} className="linha-item" style={{ flexWrap: "wrap" }}>
            <span className="stack" style={{ gap: 2 }}>
              <b>{new Date(p.agendado_para).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</b>
              <span className="apagado">{mostrarCliente && p.cliente?.nome ? `${p.cliente.nome} · ` : ""}{TIPO[p.tipo]}{p.tarefa?.titulo ? ` · ${p.tarefa.titulo}` : ""}{p.midias?.length > 1 ? ` · ${p.midias.length} arquivos` : ""}</span>
              {p.status === "erro" && p.erro && <span className="erro" style={{ fontSize: 12 }}>{p.erro}</span>}
            </span>
            <span className="acoes">
              <span className={`tag ${cls}`}>{nome}</span>
              {p.permalink && <a className="icone-btn sm" href={p.permalink} target="_blank" title="Ver no Instagram" aria-label="Ver no Instagram"><ExternalLink /></a>}
              {p.status === "erro" && <form action={tentarDeNovo}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="volta" value={volta} /><button className="icone-btn sm" title="Tentar de novo" aria-label="Tentar de novo"><RotateCcw /></button></form>}
              {["agendado", "erro"].includes(p.status) && <form action={cancelarPublicacao}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="volta" value={volta} /><Confirm titulo="Cancelar publicação" msg="Cancelar esta publicação programada?" className="icone-btn sm perigo" /></form>}
            </span>
          </div>
        );
      })}
    </div>
  );
}
