import { numeracaoDoMes } from "@/lib/numeracao";
import { db } from "@/lib/db";
import { ETAPAS, hojeISO, corCliente, iniciais } from "@/lib/format";
import Quadro, { type Card } from "@/components/Quadro";
import Janela from "@/components/Janela";
import Seletor from "@/components/Seletor";
import { Plus, CalendarClock } from "lucide-react";
import { criarTarefa, moverEtapa } from "../actions";

const FILTROS: [string, string][] = [["", "Tudo"], ["editar", "Para editar"], ["revisar", "Para revisar"], ["aprovacao", "Com o cliente"], ["atrasados", "Atrasados"]];

export default async function Producao({ searchParams }: { searchParams: Promise<{ cliente?: string; tudo?: string; f?: string; nova?: string; futuro?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  let q = d.from("tarefas").select("id,titulo,etapa,prazo,data_publicacao,editor_id,extra,formato,cliente:clientes(id,nome,cor,logo_url)").order("data_publicacao", { ascending: true, nullsFirst: false });
  if (sp.cliente) q = q.eq("cliente_id", sp.cliente);
  if (sp.f === "editar") q = q.in("etapa", ["edicao", "ajuste"]);
  if (sp.f === "aprovacao") q = q.eq("etapa", "aprovacao");
  if (sp.f === "revisar") q = q.eq("etapa", "revisao");
  if (sp.f === "atrasados") q = q.lt("prazo", hoje).not("etapa", "in", "(aprovacao,agendado,publicado)");
  if (!sp.futuro) {
    const agora = new Date(); const limite = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
    q = q.or(`data_publicacao.is.null,data_publicacao.lte.${limite}`);
  }
  if (!sp.tudo) {
    const corte = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
    q = q.or(`etapa.neq.publicado,data_publicacao.gte.${corte}`);
  }
  const [{ data: tarefas }, { data: clientes }, { data: editores }, { data: marcas }, { data: servicos }] = await Promise.all([
    q,
    d.from("clientes").select("id,nome,cor,logo_url").neq("status", "encerrado").order("nome"),
    d.from("perfis").select("id,nome,email").eq("ativo", true).order("nome"),
    d.from("marcas").select("id,nome,cliente_id").order("nome"),
    d.from("servicos").select("id,nome,preco").eq("ativo", true).order("nome"),
  ]);
  const edNome = (id: string | null) => { const e = (editores || []).find((x) => x.id === id); return e ? e.nome || e.email.split("@")[0] : null; };
  const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
  const numeros = await numeracaoDoMes((tarefas || []) as any[]);
  // Em cada coluna: agrupado por cliente, e dentro do cliente na ordem do mês (1/8, 2/8...)
  const ordem = (t: any) => Number((numeros.get(t.id) || "999/").split("/")[0]);
  (tarefas || []).sort((a: any, b: any) =>
    (a.cliente?.nome || "").localeCompare(b.cliente?.nome || "") ||
    (a.data_publicacao || "9999").slice(0, 7).localeCompare((b.data_publicacao || "9999").slice(0, 7)) ||
    (a.formato || "").localeCompare(b.formato || "") ||
    ordem(a) - ordem(b));
  const cards: Card[] = (tarefas || []).map((t: any) => {
    const atrasada = !!(t.prazo && t.prazo < hoje && !["aprovacao", "agendado", "publicado"].includes(t.etapa));
    return {
      id: t.id, titulo: t.titulo, etapa: t.etapa, href: `/painel/tarefas/${t.id}`,
      topo: t.cliente?.nome || "", cor: corCliente(t.cliente), logo: t.cliente?.logo_url, ini: iniciais(t.cliente?.nome),
      pessoa: edNome(t.editor_id), alerta: atrasada,
      tags: [t.formato && { txt: numeros.get(t.id) ? `${t.formato} ${numeros.get(t.id)}` : t.formato }, t.data_publicacao && { txt: dm(t.data_publicacao) }, atrasada && { txt: "Atrasada", cls: "erro" }, t.extra && { txt: "Extra", cls: "warn" }].filter(Boolean) as { txt: string; cls?: string }[],
    };
  });
  const url = (o: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(Object.entries({ cliente: sp.cliente, f: sp.f, ...o }).filter(([, v]) => v) as [string, string][]).toString();
    return `/painel/producao${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <div className="titulo">
        <h1>Produção</h1>
        <div className="row">
        <a className="btn sec" href="/painel/producao/programados"><CalendarClock />Programados</a>
        <Janela titulo="Nova peça" abrir={!!sp.nova} aoFechar={sp.nova ? "/painel/producao" : undefined} botao={<><Plus />Nova peça</>}>
          <form action={criarTarefa} className="form">
            <label>Cliente
              <select name="cliente_id" required defaultValue={sp.cliente || ""}>
                <option value="" disabled>Escolha</option>
                {(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label>Título<input name="titulo" required placeholder="Ex.: Vídeo de Natal" /></label>
            <label>Formato
              <select name="formato" defaultValue="Vídeo">{["Vídeo", "Foto", "Carrossel", "Story", "Gravação"].map((f) => <option key={f}>{f}</option>)}</select>
            </label>
            <label>Publica em<input type="date" name="data_publicacao" /></label>
            <label>Editor
              <select name="editor_id" defaultValue=""><option value="">Sem editor</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select>
            </label>
            <details className="mais">
              <summary>+ Mais detalhes</summary>
              <div className="form">
                <label>Marca / escola
                  <select name="marca_id" defaultValue=""><option value="">Nenhuma</option>{(marcas || []).map((m) => <option key={m.id} value={m.id}>{(clientes || []).find((c) => c.id === m.cliente_id)?.nome} › {m.nome}</option>)}</select>
                </label>
                <label>Redes<input name="redes" placeholder="Instagram + TikTok" /></label>
                <label>Prazo da edição<input type="date" name="prazo" /></label>
                <label>Serviço cobrado<select name="servico_id" defaultValue=""><option value="">Nenhum</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
                <label>Preço para o cliente<input name="preco_cliente" inputMode="decimal" placeholder="R$" /></label>
                <label className="wide">Pasta no Drive<input name="drive_url" placeholder="https://drive.google.com/..." /></label>
                <label className="wide">Briefing ou roteiro<textarea name="briefing" rows={3} /></label>
                <label className="check"><input type="checkbox" name="extra" /> Fora da grade (extra)</label>
              </div>
            </details>
            <button className="btn wide">Criar peça</button>
          </form>
        </Janela>
        </div>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10 }}>
          <Seletor clientes={clientes || []} atual={sp.cliente} href={(id) => url({ cliente: id })} />
          <nav className="subtabs">
            {FILTROS.map(([k, nome]) => <a key={k} href={url({ f: k || undefined })} className={(sp.f || "") === k ? "on" : ""}>{nome}</a>)}
          </nav>
        </div>
      </div>

      <Quadro cards={cards} etapas={ETAPAS} mover={moverEtapa} />
      <div className="row" style={{ gap: 16 }}>
        <a href={sp.futuro ? url({ futuro: undefined }) : url({ futuro: "1" })} className="apagado">{sp.futuro ? "Mostrar só até o fim do mês que vem" : "Mostrar o cronograma inteiro (meses à frente)"}</a>
        <a href={sp.tudo ? url({ tudo: undefined }) : url({ tudo: "1" })} className="apagado">{sp.tudo ? "Esconder publicados antigos" : "Mostrar publicados antigos"}</a>
      </div>
    </>
  );
}
