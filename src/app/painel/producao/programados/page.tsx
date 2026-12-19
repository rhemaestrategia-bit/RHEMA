import { db } from "@/lib/db";
import ListaPublicacoes from "@/components/ListaPublicacoes";
import { ArrowLeft } from "lucide-react";

export default async function Programados() {
  const d = db();
  const desde = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data } = await d.from("publicacoes").select("*, cliente:clientes(nome), tarefa:tarefas(titulo)").neq("status", "cancelado").gte("agendado_para", desde).order("agendado_para");
  const itens = data || [];
  const proximos = itens.filter((p) => ["agendado", "processando"].includes(p.status));
  const problemas = itens.filter((p) => p.status === "erro");
  const feitos = itens.filter((p) => p.status === "publicado").reverse();
  return (
    <>
      <div className="titulo"><div><a href="/painel/producao" className="apagado row" style={{ gap: 4 }}><ArrowLeft size={14} />Produção</a><h1>Posts programados</h1></div></div>
      {problemas.length > 0 && <section className="card"><h2 style={{ color: "var(--rosa)" }}>Não publicaram</h2><ListaPublicacoes itens={problemas} volta="/painel/producao/programados" mostrarCliente /></section>}
      <section className="card"><h2>Próximos</h2>{proximos.length ? <ListaPublicacoes itens={proximos} volta="/painel/producao/programados" mostrarCliente /> : <div className="vazio-box">Nada programado. Abra uma peça e use "Publicar no Instagram".</div>}</section>
      {feitos.length > 0 && <section className="card"><h2>Publicados nos últimos 7 dias</h2><ListaPublicacoes itens={feitos} volta="/painel/producao/programados" mostrarCliente /></section>}
    </>
  );
}
