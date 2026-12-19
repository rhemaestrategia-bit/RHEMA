import Avatar from "@/components/Avatar";
import { listaCores } from "@/components/IdentidadeMarca";
import { dataBR } from "@/lib/format";
import { FolderOpen, CheckCircle2 } from "lucide-react";

/** Três situações só: a fazer, para aprovar e pronto. */
export const situacaoPeca = (t: any) => (t.etapa === "aprovacao" || t.etapa === "ajuste") ? "aprovar" : ["agendado", "publicado"].includes(t.etapa) ? "pronto" : ["revisao"].includes(t.etapa) ? "revisar" : "fazer";
const NOME = { fazer: "A fazer", revisar: "Para revisar", aprovar: "Com o cliente", pronto: "Pronto" } as Record<string, string>;

/** Semana em colunas (como o controle do editor): um cartão por peça, agrupando quando um cliente tem muitas no mesmo dia. */
export default function SemanaQuadro({ dias, tarefas, numeros, hoje, editores }: { dias: string[]; tarefas: any[]; numeros: Map<string, string>; hoje: string; editores?: Map<string, string> }) {
  const Cartao = ({ t }: { t: any }) => {
    const st = situacaoPeca(t);
    const cor = listaCores(t.marca?.cores)[0];
    return (
      <a href={`/painel/tarefas/${t.id}`} className={`sq-card ${st}`}>
        <span className="sq-cli"><Avatar c={t.cliente} size={20} /><span>{t.cliente?.nome}{t.marca && t.marca.nome !== t.cliente?.nome ? ` · ${t.marca.nome}` : ""}</span>{cor && <i style={{ background: cor }} />}</span>
        <b className="sq-tit">{t.titulo}</b>
        <span className="sq-meta">{t.formato || "Post"}{numeros.get(t.id) ? ` ${numeros.get(t.id)}` : ""}{t.redes ? ` · ${t.redes}` : ""}</span>
        {editores && t.editor_id && <span className="sq-meta">Editor: {editores.get(t.editor_id) || "—"}</span>}
        <span className="sq-rodape">
          <span className={`sq-st ${st}`}>{NOME[st]}</span>
          {t.drive_url && <FolderOpen size={13} aria-label="Tem pasta no Drive" />}
          {t.arquivo_url && <CheckCircle2 size={13} color="#7ee2b8" aria-label="Vídeo final no Drive" />}
        </span>
      </a>
    );
  };
  return (
    <div className="sq-semana" style={{ gridTemplateColumns: `repeat(${Math.min(dias.length, 7)}, minmax(0, 1fr))` }}>
      {dias.map((d) => {
        const ts = tarefas.filter((t) => t.data_publicacao === d);
        const porCli = new Map<string, any[]>();
        for (const t of ts) porCli.set(t.cliente?.id || "", [...(porCli.get(t.cliente?.id || "") || []), t]);
        return (
          <div key={d} className={`sq-dia ${d === hoje ? "hoje" : ""}`}>
            <div className="sq-dia-cab"><b>{dataBR(d, { weekday: "short" }).replace(".", "")}</b><span>{d.slice(8, 10)}/{d.slice(5, 7)}</span></div>
            {[...porCli.values()].map((lista) => lista.length > 3 ? (
              <details key={lista[0].id} className="sq-grupo">
                <summary className={`sq-card ${lista.every((t) => situacaoPeca(t) === "pronto") ? "pronto" : lista.some((t) => situacaoPeca(t) === "aprovar") ? "aprovar" : "fazer"}`}>
                  <span className="sq-cli"><Avatar c={lista[0].cliente} size={20} /><span>{lista[0].cliente?.nome}</span></span>
                  <b className="sq-tit">{lista.length} peças</b>
                  <span className="sq-meta">{lista.filter((t) => situacaoPeca(t) === "pronto").length} prontas · toque para ver</span>
                </summary>
                <div className="stack" style={{ gap: 6, marginTop: 6 }}>{lista.map((t) => <Cartao key={t.id} t={t} />)}</div>
              </details>
            ) : lista.map((t) => <Cartao key={t.id} t={t} />))}
            {!ts.length && <span className="vazio">—</span>}
          </div>
        );
      })}
    </div>
  );
}
