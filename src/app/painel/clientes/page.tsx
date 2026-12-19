import { db } from "@/lib/db";
import { brl, limitesMes, mesAtual, FINALIZADAS, corCliente } from "@/lib/format";
import Avatar from "@/components/Avatar";
import Janela from "@/components/Janela";
import { Plus } from "lucide-react";
import { criarCliente } from "../actions";

const STATUS: Record<string, [string, string]> = { onboarding: ["Começando", "brand"], ativo: ["Ativo", "ok"], pausado: ["Pausado", "warn"], encerrado: ["Encerrado", ""] };

export default async function Clientes({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const { ini, prox } = limitesMes(mesAtual());
  const [{ data: clientes }, { data: tarefas }, { data: cobr }, { data: pend }] = await Promise.all([
    d.from("clientes").select("*").order("nome"),
    d.from("tarefas").select("cliente_id,etapa,extra").gte("data_publicacao", ini).lt("data_publicacao", prox),
    d.from("cobrancas").select("cliente_id,status").gte("competencia", ini).lt("competencia", prox),
    d.from("tarefas").select("cliente_id").eq("etapa", "aprovacao"),
  ]);
  const ver = sp.ver || "atuais";
  const lista = (clientes || []).filter((c) => (ver === "encerrados" ? c.status === "encerrado" : c.status !== "encerrado"));
  const encerrados = (clientes || []).filter((c) => c.status === "encerrado").length;

  return (
    <>
      <div className="titulo">
        <h1>Clientes</h1>
        <Janela titulo="Novo cliente" botao={<><Plus />Novo cliente</>}>
          <form action={criarCliente} className="form">
            <label>Nome<input name="nome" required /></label>
            <label>Foto de perfil<input type="file" name="logo" accept="image/*" /></label>
            <label>Tipo<select name="tipo"><option value="social">Social media (mensal)</option><option value="parceira">Agência parceira (por demanda)</option></select></label>
            <label>WhatsApp<input name="whatsapp" placeholder="11 99999-9999" /></label>
            <label>Valor mensal (R$)<input name="valor_mensal" inputMode="decimal" /></label>
            <details className="mais">
              <summary>+ Mais detalhes</summary>
              <div className="form">
                <label>E-mail<input name="email" type="email" /></label>
                <label>Plano<input name="plano_nome" placeholder="Social media completo" /></label>
                <label>Dia de vencimento<input name="dia_vencimento" type="number" min={1} max={28} defaultValue={10} /></label>
              </div>
            </details>
            <button className="btn wide">Cadastrar e gerar código de acesso</button>
          </form>
        </Janela>
      </div>
      <nav className="subtabs">
        <a href="/painel/clientes" className={ver === "atuais" ? "on" : ""}>Atuais <span className="n">{(clientes || []).length - encerrados}</span></a>
        <a href="/painel/clientes?ver=encerrados" className={ver === "encerrados" ? "on" : ""}>Encerrados <span className="n">{encerrados}</span></a>
      </nav>

      <div className="clientes">
        {lista.map((c) => {
          const ts = (tarefas || []).filter((t) => t.cliente_id === c.id && !t.extra);
          const feitas = ts.filter((t) => FINALIZADAS.includes(t.etapa)).length;
          const pendentes = (pend || []).filter((t) => t.cliente_id === c.id).length;
          const cb = (cobr || []).find((x) => x.cliente_id === c.id);
          const [stNome, stCls] = STATUS[c.status] || ["", ""];
          return (
            <a key={c.id} href={`/painel/clientes/${c.id}`} className="ccard" style={{ ["--c" as any]: corCliente(c) }}>
              <div className="topo">
                <Avatar c={c} size={46} />
                <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                  <span className="nome">{c.nome}</span>
                  <span className="row" style={{ gap: 6 }}><span className={`tag ${stCls}`}>{stNome}</span><span className="apagado">{c.tipo === "parceira" ? "Por demanda" : brl(c.valor_mensal) + "/mês"}</span></span>
                </div>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <div className="row between apagado"><span>Entregas do mês</span><span>{ts.length ? `${feitas} de ${ts.length}` : "sem grade"}</span></div>
                <div className="bar"><div style={{ width: `${ts.length ? (feitas / ts.length) * 100 : 0}%`, background: corCliente(c) }} /></div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {pendentes > 0 && <span className="tag warn">{pendentes} para aprovar</span>}
                {cb && <span className={`tag ${cb.status === "pago" ? "ok" : "erro"}`}>{cb.status === "pago" ? "Mês pago" : "Mês em aberto"}</span>}
              </div>
            </a>
          );
        })}
        {!lista.length && <div className="vazio-box">Nenhum cliente aqui.</div>}
      </div>
    </>
  );
}
