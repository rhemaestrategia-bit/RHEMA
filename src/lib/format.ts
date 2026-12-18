import { headers } from "next/headers";

export const ETAPAS = [
  { id: "roteiro", nome: "Roteiro" },
  { id: "gravacao", nome: "Gravação" },
  { id: "edicao", nome: "Edição" },
  { id: "revisao", nome: "Revisão interna" },
  { id: "aprovacao", nome: "Aprovação do cliente" },
  { id: "ajuste", nome: "Ajuste pedido" },
  { id: "agendado", nome: "Agendado" },
  { id: "publicado", nome: "Publicado" },
] as const;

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
