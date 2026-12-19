export type M = Record<string, any> & { competencia: string };

export const CAMPOS = {
  organico: [
    ["seguidores_ig", "Seguidores Instagram"], ["seguidores_tiktok", "Seguidores TikTok"], ["seguidores_outros", "Seguidores outras redes"],
    ["alcance", "Alcance (contas alcançadas)"], ["visualizacoes", "Visualizações"], ["interacoes", "Interações (curtidas, comentários, salvos)"], ["cliques_bio", "Cliques no link da bio"], ["novos_seguidores", "Novos seguidores no mês"], ["deixaram_seguir", "Deixaram de seguir"],
  ],
  meta: [["meta_investimento", "Investimento (R$)"], ["meta_alcance", "Alcance"], ["meta_cliques", "Cliques no link"], ["meta_leads", "Leads"], ["meta_conversas", "Conversas no WhatsApp"]],
  google: [["google_investimento", "Investimento (R$)"], ["google_impressoes", "Impressões"], ["google_cliques", "Cliques"], ["google_conversoes", "Conversões"]],
  negocio: [["vendas", "Vendas fechadas"], ["faturamento_cliente", "Faturamento gerado (R$)"]],
} as const;

const num = (v: any) => (v == null || v === "" ? 0 : Number(v));
export function calc(m?: M | null) {
  if (!m) return null;
  const seguidores = num(m.seguidores_ig) + num(m.seguidores_tiktok) + num(m.seguidores_outros);
  const invest = num(m.meta_investimento) + num(m.google_investimento);
  const leads = num(m.meta_leads) + num(m.meta_conversas) + num(m.google_conversoes);
  const cliques = num(m.meta_cliques) + num(m.google_cliques);
  return {
    seguidores, invest, leads, cliques,
    alcance: num(m.alcance) + num(m.meta_alcance),
    interacoes: num(m.interacoes),
    cliquesBio: num(m.cliques_bio),
    engajamento: num(m.alcance) ? (num(m.interacoes) / num(m.alcance)) * 100 : 0,
    cpl: leads ? invest / leads : 0,
    meta: num(m.meta_investimento), google: num(m.google_investimento),
    vendas: num(m.vendas), faturamento: num(m.faturamento_cliente),
    roas: invest && num(m.faturamento_cliente) ? num(m.faturamento_cliente) / invest : 0,
  };
}
export type Calc = NonNullable<ReturnType<typeof calc>>;

export function variacao(atual: number, antes: number | undefined | null) {
  if (!antes) return null;
  return ((atual - antes) / antes) * 100;
}
export const compacto = (n: number) => new Intl.NumberFormat("pt-BR", { notation: n >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);

export function mesesAte(mes: string, qtd: number) {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: qtd }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (qtd - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
