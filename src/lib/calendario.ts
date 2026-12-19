import "server-only";
import { db } from "./db";
import { limitesMes, horaBR, FINALIZADAS } from "./format";
import { numeracaoDoMes } from "./numeracao";
import type { PostCal, EventoCal } from "@/components/CalendarioOficial";

const DIAS_PL = ["domingos", "segundas", "terças", "quartas", "quintas", "sextas", "sábados"];

/** Dados do calendário oficial de um cliente num mês. */
export async function dadosCalendario(cliente: any, mes: string) {
  const d = db();
  const { ini, prox } = limitesMes(mes);
  const [{ data: ts }, { data: comps }, { data: grade }, { data: marcas }] = await Promise.all([
    d.from("tarefas").select("*,marca:marcas(nome)").eq("cliente_id", cliente.id).gte("data_publicacao", ini).lt("data_publicacao", prox).order("data_publicacao"),
    d.from("compromissos").select("id,titulo,tipo,inicio").eq("cliente_id", cliente.id).gte("inicio", `${ini}T03:00:00Z`).lt("inicio", `${prox}T03:00:00Z`),
    d.from("grade_semanal").select("dia_semana").eq("cliente_id", cliente.id),
    d.from("marcas").select("instagram").eq("cliente_id", cliente.id).not("instagram", "is", null).limit(1),
  ]);
  const lista = (ts || []).filter((t: any) => !t.extra || true);
  const numeros = await numeracaoDoMes(lista as any[]);
  const diaSP = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso));
  const posts: PostCal[] = lista.map((t: any) => {
    const [n, total] = (numeros.get(t.id) || "").split("/").map(Number);
    return {
      id: t.id, dia: t.data_publicacao, n: n || undefined, total: total || undefined, formato: (t.formato || "").replace(" (anúncio)", ""), titulo: t.titulo,
      categoria: t.categoria, detalhe: t.detalhe, etiqueta: t.etiqueta, marca: cliente.tipo === "parceira" ? t.marca?.nome : null,
      situacao: FINALIZADAS.includes(t.etapa) ? "pronto" : t.etapa === "aprovacao" ? "aprovar" : "fazer",
    };
  });
  const eventos: EventoCal[] = (comps || []).map((x: any) => ({ id: x.id, dia: diaSP(x.inicio), titulo: x.titulo, tipo: x.tipo, hora: horaBR(x.inicio) }));
  const dias = [...new Set((grade || []).map((g: any) => g.dia_semana))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => DIAS_PL[x]);
  const subtitulo = `Cronograma oficial de conteúdo${dias.length ? ` (${dias.length > 1 ? dias.slice(0, -1).join(", ") + " e " + dias.at(-1) : dias[0]})` : ""}`;
  const ig = marcas?.[0]?.instagram || cliente.instagram_usuario || null;
  const arroba = ig ? `@${String(ig).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "")}` : null;
  return { posts, eventos, subtitulo, arroba };
}
