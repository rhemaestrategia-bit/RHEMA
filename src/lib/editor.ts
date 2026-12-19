/** Tipos de edição do editor por demanda e o valor de cada entrega. */
export const TIPOS_EDICAO = [
  { id: "padrao", nome: "Padrão" },
  { id: "podcast", nome: "Podcast (episódio)" },
  { id: "corte", nome: "Corte / chamada" },
] as const;
export const nomeTipo = (id?: string | null) => TIPOS_EDICAO.find((t) => t.id === id)?.nome || "Padrão";

export function tipoEdicao(t: { tipo_edicao?: string | null; formato?: string | null; titulo?: string | null }) {
  if (t.tipo_edicao) return t.tipo_edicao;
  const f = (t.formato || "").toLowerCase(), tit = (t.titulo || "").toLowerCase();
  if (/epis[oó]dio completo|podcast completo/.test(f) || /epis[oó]dio completo/.test(tit)) return "podcast";
  if (/^(corte|chamada|recorte)/.test(f) || /\b(corte|recorte|chamada)\b/.test(tit)) return "corte";
  return "padrao";
}

type Valor = { editor_id: string; formato: string; valor: number | string };
/** Valor da entrega: valor especial do cliente (se houver) > valor do tipo > valor antigo por formato. */
export function valorEdicao(t: { cliente_id?: string; formato?: string | null; tipo_edicao?: string | null; titulo?: string | null }, editorId: string, valores: Valor[]) {
  const doEditor = valores.filter((v) => v.editor_id === editorId);
  const cli = doEditor.find((v) => v.formato === `cliente:${t.cliente_id}`);
  if (cli) return Number(cli.valor);
  const tipo = doEditor.find((v) => v.formato === tipoEdicao(t));
  if (tipo) return Number(tipo.valor);
  const fmt = doEditor.find((v) => v.formato === t.formato);
  return fmt ? Number(fmt.valor) : 0;
}

export const linkDoDrive = (u: string) => /^https:\/\/(drive|docs)\.google\.com\//.test(u.trim());
