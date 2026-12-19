import { db } from "@/lib/db";

/** Modelo de combinados que a admin pode editar em cada contrato. */
export const COMBINADOS_MODELO = `1. Entregas
Os conteúdos seguem o cronograma do contrato. Cada peça fica disponível no app para aprovação antes da data de publicação.

2. Aprovação
A aprovação ou o pedido de ajuste é feito pelo app em até 2 dias úteis. Sem resposta nesse prazo, a Rhema pode publicar a peça como está para não atrasar o cronograma.

3. Ajustes
Cada peça tem direito a 1 rodada de ajustes. Mudanças de roteiro depois da gravação contam como nova peça.

4. Gravações
As gravações são marcadas pelo app com pelo menos 3 dias de antecedência. Remarcações com menos de 24 horas podem ser cobradas como diária.

5. Materiais
Logo, fontes, cores e acessos necessários são enviados pelo cliente no início do contrato.

6. Pagamento
O pagamento é feito na data combinada. Atrasos podem pausar as entregas até a regularização.

7. Cancelamento
O cancelamento precisa ser avisado com 30 dias de antecedência.`;

/** O contrato vigente (ou o mais recente) do cliente, com os entregáveis e o que já foi entregue. */
export async function contratoDoCliente(clienteId: string) {
  const d = db();
  const { data: cts } = await d.from("contratos").select("*,entregaveis:contrato_entregaveis(*)").eq("cliente_id", clienteId).in("status", ["ativo", "assinado", "rascunho"]).order("inicio", { ascending: false, nullsFirst: false });
  const ct = (cts || []).find((x) => x.status !== "rascunho") || (cts || [])[0] || null;
  if (!ct) return null;
  let q = d.from("tarefas").select("formato,data_publicacao").eq("cliente_id", clienteId).in("etapa", ["agendado", "publicado"]);
  if (ct.inicio) q = q.gte("data_publicacao", ct.inicio);
  if (ct.fim) q = q.lte("data_publicacao", ct.fim);
  const { data: feitos } = await q;
  const entregaveis = (ct.entregaveis || []).map((e: any) => {
    const n = e.entregues_antes + (feitos || []).filter((t) => (t.formato || "").toLowerCase() === e.formato.toLowerCase()).length;
    return { ...e, feitos: n, pct: e.quantidade ? Math.min(100, Math.round((n / e.quantidade) * 100)) : 0 };
  });
  return { ...ct, entregaveis };
}

/** Falta o cliente aceitar os combinados (nunca aceitou, ou o texto mudou depois do aceite). */
export const aceitePendente = (ct: any) => !!ct?.combinados?.trim() && (!ct.aceito_em || (ct.combinados_em && new Date(ct.aceito_em) < new Date(ct.combinados_em)));
