import { headers } from "next/headers";

export const ETAPAS = [
  { id: "roteiro", nome: "Roteiro", cor: "#5ecbff" },
  { id: "gravacao", nome: "Gravação", cor: "#ff9f6b" },
  { id: "edicao", nome: "Edição", cor: "#a78bfa" },
  { id: "revisao", nome: "Revisão interna", cor: "#e879f9" },
  { id: "aprovacao", nome: "Aprovação do cliente", cor: "#ffc857" },
  { id: "ajuste", nome: "Ajuste pedido", cor: "#ff7a9c" },
  { id: "agendado", nome: "Agendado", cor: "#2dd4bf" },
  { id: "publicado", nome: "Publicado", cor: "#7ee2b8" },
] as const;

export const etapaCor = (id: string) => ETAPAS.find((e) => e.id === id)?.cor ?? "#c9a6f5";

// Cores dos clientes: bem diferentes entre si, todas legíveis no roxo escuro.
export const PALETA_CLIENTES = ["#ff7eb6", "#ffb86b", "#ffe066", "#7ee2b8", "#5ecbff", "#a78bfa", "#fb923c", "#34d399", "#f472b6", "#60a5fa", "#e879f9", "#facc15", "#2dd4bf", "#f87171"];
const COR_PADRAO_ANTIGA = ["#7c4dbe", "#7C4DBE", "", null, undefined];
export function corCliente(c: { id?: string | null; cor?: string | null } | null | undefined) {
  if (c?.cor && !COR_PADRAO_ANTIGA.includes(c.cor)) return c.cor;
  const id = c?.id || "";
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETA_CLIENTES[h % PALETA_CLIENTES.length];
}
export function iniciais(nome?: string | null) {
  const p = (nome || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || "?") + (p.length > 1 ? p[p.length - 1][0] : p[0]?.[1] || "")).toUpperCase();
}

export const etapaNome = (id: string) => ETAPAS.find((e) => e.id === id)?.nome ?? id;

// O que o cliente vê (sem bastidores)
export function statusCliente(etapa: string) {
  if (etapa === "aprovacao") return { txt: "Aguardando você", cls: "warn" };
  if (etapa === "agendado") return { txt: "Aprovado", cls: "brand" };
  if (etapa === "publicado") return { txt: "Publicado", cls: "ok" };
  return { txt: "Em produção", cls: "muted" };
}

export const FINALIZADAS = ["agendado", "publicado"];

export const brl = (v: number | null | undefined) =>
  (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const TZ = "America/Sao_Paulo";

export function dataBR(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = {}) {
  if (!d) return "—";
  const date = typeof d === "string" && d.length === 10 ? new Date(d + "T12:00:00") : new Date(d);
  return date.toLocaleDateString("pt-BR", { timeZone: TZ, ...opts });
}

export function horaBR(d: string | Date) {
  return new Date(d).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

export const diaSemana = (d: string) => dataBR(d, { weekday: "short", day: "2-digit", month: "2-digit" });

// Data de hoje em São Paulo, AAAA-MM-DD
export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function mesAtual() {
  return hojeISO().slice(0, 7);
}

export function limitesMes(mes: string) {
  const [y, m] = mes.split("-").map(Number);
  const ini = `${mes}-01`;
  const fimDate = new Date(Date.UTC(y, m, 0));
  const fim = fimDate.toISOString().slice(0, 10);
  const prox = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { ini, fim, prox, dias: fimDate.getUTCDate() };
}

export const nomeMes = (mes: string) =>
  new Date(mes + "-15T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function waLink(numero: string | null | undefined, texto: string) {
  const dig = (numero || "").replace(/\D/g, "");
  const n = dig ? (dig.length <= 11 ? "55" + dig : dig) : "";
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export async function baseUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  return `${proto}://${host}`;
}


/** Meta de faturamento do ano. Usa a tabela de metas por ano; enquanto ela não existir, a meta única vale para 2027 e 2026 foi R$ 60 mil. */
export function metaDoAno(conf: any, ano: string): number {
  const tab = conf?.metas_ano && typeof conf.metas_ano === "object" ? conf.metas_ano : null;
  if (tab && tab[ano] != null) return Number(tab[ano]) || 0;
  if (!tab) return ano === "2026" ? 60000 : ano === "2027" ? Number(conf?.meta_anual || 0) : 0;
  return 0;
}
