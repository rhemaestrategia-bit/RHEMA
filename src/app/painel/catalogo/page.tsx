import { db } from "@/lib/db";
import { brl } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { criarServico, apagar } from "../actions";

const TIPO: Record<string, string> = { entrega: "Entrega", compromisso: "Compromisso", continuo: "Serviço contínuo" };
const UNID: Record<string, string> = { mes: "por mês", peca: "por peça", gravacao: "por gravação" };

export default async function Catalogo() {
  const { data: servicos } = await db().from("servicos").select("*").order("nome");
  return (
    <>
      <h1>Configurações</h1>
      <nav className="subtabs"><a href="/painel/config" className="">Geral</a><a href="/painel/config?aba=integracoes" className="">Integrações</a><a href="/painel/catalogo" className="on">Catálogo de serviços</a></nav>
      <section className="card">
        <table>
          <thead><tr><th>Serviço</th><th>Tipo</th><th>Preço</th><th></th></tr></thead>
          <tbody>
            {(servicos || []).map((s) => (
              <tr key={s.id}>
                <td><b>{s.nome}</b></td><td>{TIPO[s.tipo]}</td><td>{brl(s.preco)} {UNID[s.unidade]}</td>
                <td><form action={apagar}><input type="hidden" name="tabela" value="servicos" /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="volta" value="/painel/catalogo" /><Confirm /></form></td>
              </tr>
            ))}
            {!servicos?.length && <tr><td colSpan={4} className="muted">Cadastre o que a Rhema vende: social media, gravação, edição de vídeo, tráfego pago...</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Novo serviço</h2>
        <form action={criarServico} className="form">
          <label>Nome<input name="nome" required placeholder="Edição de vídeo" /></label>
          <label>Tipo<select name="tipo"><option value="entrega">Entrega</option><option value="compromisso">Compromisso</option><option value="continuo">Serviço contínuo</option></select></label>
          <label>Unidade<select name="unidade"><option value="mes">Por mês</option><option value="peca">Por peça</option><option value="gravacao">Por gravação</option></select></label>
          <label>Preço (R$)<input name="preco" inputMode="decimal" /></label>
          <button className="btn">Adicionar</button>
        </form>
      </section>
    </>
  );
}
