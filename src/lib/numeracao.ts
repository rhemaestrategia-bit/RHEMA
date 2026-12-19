import "server-only";
import { db } from "./db";

/** "3/8": posição do post no mês do cliente, contada por formato. Calculado na hora, então nunca fica errado. */
export async function numeracaoDoMes(tarefas: { cliente_id?: string; cliente?: { id?: string } | null; data_publicacao?: string | null }[]) {
  const clientes = [...new Set(tarefas.map((t) => t.cliente_id || t.cliente?.id).filter(Boolean))] as string[];
  const meses = [...new Set(tarefas.map((t) => (t.data_publicacao || "").slice(0, 7)).filter(Boolean))].sort();
  const mapa = new Map<string, string>();
  if (!clientes.length || !meses.length) return mapa;
  const ini = `${meses[0]}-01`;
  const [a, m] = meses[meses.length - 1].split("-").map(Number);
  const fim = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
  const { data: brutos } = await db().from("tarefas").select("id,cliente_id,formato,titulo,data_publicacao,criado_em").in("cliente_id", clientes).gte("data_publicacao", ini).lt("data_publicacao", fim).order("data_publicacao").order("criado_em");
  // Desempate estável: data, depois título em ordem natural ("2" antes de "10"), depois criação
  const data = (brutos || []).sort((a, b) => a.data_publicacao.localeCompare(b.data_publicacao) || (a.titulo || "").localeCompare(b.titulo || "", "pt-BR", { numeric: true }) || (a.criado_em || "").localeCompare(b.criado_em || "") || a.id.localeCompare(b.id));
  const grupos = new Map<string, string[]>();
  for (const t of data || []) { const k = `${t.cliente_id}|${t.formato || ""}|${t.data_publicacao.slice(0, 7)}`; grupos.set(k, [...(grupos.get(k) || []), t.id]); }
  for (const ids of grupos.values()) ids.forEach((id, i) => mapa.set(id, `${i + 1}/${ids.length}`));
  return mapa;
}
