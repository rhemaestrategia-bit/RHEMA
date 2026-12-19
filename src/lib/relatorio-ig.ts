// Lê o texto de um relatório do Instagram (como o que vem do app ou de um resumo) e tira os números.
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[–—]/g, "-").replace(/\u00a0/g, " ");
const n = (v?: string | null) => {
  if (!v) return null;
  const t = v.replace(/\s/g, "").replace(/[.,]+$/, "");
  if (/^-?[\d.]+,\d+$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""));
  const x = Number(t.replace(",", "."));
  return isFinite(x) ? x : null;
};
const achar = (t: string, re: RegExp) => n(t.match(re)?.[1]);

function faixa(t: string, inicio: string, fim: string[]): [number, number] | null {
  const i = t.indexOf(inicio);
  if (i < 0) return null;
  let j = t.length;
  for (const f of fim) { const k = t.indexOf(f, i + inicio.length); if (k > 0 && k < j) j = k; }
  return [i + inicio.length, j];
}
function trecho(t: string, inicio: string, fim: string[]) {
  const f = faixa(t, inicio, fim);
  return f ? t.slice(f[0], f[1]) : "";
}
function lista(bloco: string) {
  const out: { nome: string; pct: number }[] = [];
  for (const m of bloco.matchAll(/^[\s*•-]*([a-z\u00c0-\u00ff][\w\s\u00c0-\u00ff+]*?)\s*[:\t]\s*([\d,.]+)\s*%/gim)) out.push({ nome: m[1].trim(), pct: n(m[2]) || 0 });
  return out;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function lerRelatorioInstagram(texto: string) {
  const original = texto;
  const t = norm(texto.normalize("NFC"));
  const orig = texto.normalize("NFC").replace(/[–—]/g, "-");
  const r: Record<string, any> = {};
  r.visualizacoes = achar(t, /visualizacoes totais\s*:?\s*([\d.,]+)/);
  r.visualizadores = achar(t, /(?:^|\n)[\s*•-]*visualizadores\s*:?\s*([\d.,]+)/);
  r.views_seguidores = achar(t, /visualizacoes de seguidores\s*:?\s*([\d.,]+)/);
  r.views_nao_seguidores = achar(t, /visualizacoes de nao seguidores\s*:?\s*([\d.,]+)/);
  r.var_visualizacoes = achar(t, /variacao das visualizacoes\s*:?\s*(-?[\d.,]+)\s*%/);
  r.var_visualizadores = achar(t, /variacao dos visualizadores\s*:?\s*(-?[\d.,]+)\s*%/);
  r.visitas_perfil = achar(t, /visitas ao perfil\s*:?\s*([\d.,]+)/);
  r.cliques_bio = achar(t, /(?:toques|cliques) no link da bio\s*:?\s*([\d.,]+)/);
  r.seguidores = achar(t, /total de seguidores\s*:?\s*([\d.,]+)/);
  r.novos = achar(t, /novos seguidores\s*:?\s*\+?([\d.,]+)/);
  r.deixaram = achar(t, /deixaram de seguir\s*:?\s*-?([\d.,]+)/);

  // Visualizações e interações por formato
  const formatos: Record<string, { views?: number; interacoes?: number }> = {};
  const blocoViews = trecho(t, "visualizacoes por tipo de conteudo", ["interacoes por tipo", "\n3."]);
  for (const [chave, re] of [["Stories", /stories?\s*[:\t ]\s*([\d.,]+)/], ["Reels", /reels\s*[:\t ]\s*([\d.,]+)/], ["Publicações", /publicacoes[^\n\d]*?([\d.,]+)/], ["Ao vivo", /(?:videos )?ao vivo\s*[:\t ]\s*([\d.,]+)/]] as [string, RegExp][]) {
    const v = n(blocoViews.match(re)?.[1]); if (v != null) (formatos[chave] ||= {}).views = v;
  }
  const blocoInter = trecho(t, "interacoes por tipo de conteudo", ["atividade do perfil", "\n4."]);
  for (const [chave, re] of [["Stories", /stories?\s*:?\s*([\d.,]+)/], ["Reels", /reels\s*:?\s*([\d.,]+)/], ["Publicações", /publicacoes\s*:?\s*([\d.,]+)/], ["Ao vivo", /(?:videos )?ao vivo\s*:?\s*([\d.,]+)/]] as [string, RegExp][]) {
    const v = n(blocoInter.match(re)?.[1]); if (v != null) (formatos[chave] ||= {}).interacoes = v;
  }
  r.formatos = formatos;
  r.interacoes = Object.values(formatos).reduce((s, f) => s + (f.interacoes || 0), 0) || null;

  // Público
  const mulheres = achar(t, /mulheres\s*:?\s*([\d.,]+)\s*%/), homens = achar(t, /homens\s*:?\s*([\d.,]+)\s*%/);
  const idades: { nome: string; pct: number }[] = [];
  for (const m of t.matchAll(/(\d{2}\s*-\s*\d{2}|65\s*\+)\s*(?:anos)?\s*[\t: ]\s*([\d,.]+)\s*%/g)) idades.push({ nome: m[1].replace(/\s/g, ""), pct: n(m[2]) || 0 });
  const blocoOriginal = (inicio: string, fim: string[]) => { const f = faixa(t, inicio, fim); return f ? orig.slice(f[0], f[1]) : ""; };
  r.publico = {
    genero: mulheres != null || homens != null ? { mulheres, homens } : null,
    idades: idades.length ? idades : null,
    paises: lista(blocoOriginal("principais paises", ["principais idiomas", "principais cidades", "\n8."])),
    idiomas: lista(blocoOriginal("principais idiomas", ["principais cidades", "\n8.", "principais indicadores"])),
    cidades: lista(blocoOriginal("principais cidades", ["principais paises", "principais idiomas", "\n8."])),
  };
  const periodo = original.match(/(?:per[ií]odo analisado:?|—)\s*([^\n]+)/i)?.[1]?.trim();
  r.periodo = periodo || null;
  const achados = ["visualizacoes", "visualizadores", "visitas_perfil", "cliques_bio", "seguidores", "novos", "deixaram"].filter((k) => r[k] != null).length;
  return { dados: r, achados };
}
