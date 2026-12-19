import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getStaff, getClienteId } from "@/lib/session";
import { mesAtual, nomeMes } from "@/lib/format";
import { dadosCalendario } from "@/lib/calendario";
import CalendarioOficial from "@/components/CalendarioOficial";
import BotaoImprimir from "./BotaoImprimir";

export const dynamic = "force-dynamic";

/** Calendário do mês no modelo oficial, pronto para salvar em PDF e mandar ao cliente. */
export default async function CalendarioImprimir({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [staff, clienteSessao] = await Promise.all([getStaff(), getClienteId()]);
  if (!staff && clienteSessao !== id) redirect("/entrar");
  const { data: c } = await db().from("clientes").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : (mesAtual() < "2027-01" ? "2027-01" : mesAtual());
  const [y, m] = mes.split("-").map(Number);
  const mesDe = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
  const dados = await dadosCalendario(c, mes);
  return (
    <main className="co-pagina">
      <div className="nao-imprime co-barra">
        <a href={staff ? `/painel/clientes/${id}?aba=conteudo` : "/app"}>← Voltar</a>
        <span className="row" style={{ gap: 8 }}>
          <a href={`/calendario/${id}?mes=${mesDe(-1)}`}>‹ {nomeMes(mesDe(-1)).split(" ")[0]}</a>
          <a href={`/calendario/${id}?mes=${mesDe(1)}`}>{nomeMes(mesDe(1)).split(" ")[0]} ›</a>
          <BotaoImprimir />
        </span>
      </div>
      <CalendarioOficial mes={mes} nomeMes={nomeMes(mes)} cliente={c.nome} arroba={dados.arroba} subtitulo={dados.subtitulo} posts={dados.posts} eventos={dados.eventos} imprimir />
    </main>
  );
}
