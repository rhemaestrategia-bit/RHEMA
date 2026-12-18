import { db } from "@/lib/db";
import { brl } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { convidar, salvarPerfil, salvarValorEditor, apagar } from "../../actions";

export default async function Equipe() {
  const d = db();
  const [{ data: perfis }, { data: convites }, { data: valores }] = await Promise.all([
    d.from("perfis").select("*").order("nome"),
    d.from("convites").select("*"),
    d.from("valores_editor").select("*"),
  ]);

  return (
    <>
      <h1>Financeiro</h1>
      <nav className="subtabs">
        <a href="/painel/financeiro" className="">Cobranças e resultado</a>
        <a href="/painel/financeiro/equipe" className="on">Equipe e pagamentos</a>
      </nav>
      <p className="muted">O valor a pagar de cada pessoa no mês aparece em "Cobranças e resultado", no bloco Pagamento da equipe.</p>

      <section className="card">
        <h2>Convidar pessoa</h2>
        <p className="muted">A pessoa entra em /login com este e-mail e recebe um link de acesso.</p>
        <form action={convidar} className="form">
          <label>E-mail<input name="email" type="email" required /></label>
          <label>Nome<input name="nome" /></label>
          <label>Papel<select name="papel"><option value="editor">Editor</option><option value="admin">Admin</option></select></label>
          <button className="btn">Convidar</button>
        </form>
        {(convites || []).map((c) => (
          <div key={c.email} className="row between">
            <span>{c.nome || c.email} · {c.email} <span className="tag warn">Convite pendente</span></span>
            <form action={apagar}><input type="hidden" name="tabela" value="convites" /><input type="hidden" name="id" value={c.email} /><input type="hidden" name="volta" value="/painel/financeiro/equipe" /><Confirm label="Cancelar" /></form>
          </div>
        ))}
      </section>

      {(perfis || []).map((p) => {
        const vs = (valores || []).filter((v) => v.editor_id === p.id);
        return (
          <section key={p.id} className="card">
            <div className="row between"><h2>{p.nome || p.email}</h2><span className="tag brand">{p.papel === "admin" ? "Admin" : "Editor"}</span></div>
            <form action={salvarPerfil} className="form">
              <input type="hidden" name="id" value={p.id} />
              <label>Nome<input name="nome" defaultValue={p.nome || ""} /></label>
              <label>Função<input name="funcao" defaultValue={p.funcao || ""} placeholder="Editor de vídeo" /></label>
              <label>Capacidade (peças por semana)<input name="capacidade_semanal" type="number" defaultValue={p.capacidade_semanal ?? ""} /></label>
              <label>Papel<select name="papel" defaultValue={p.papel}><option value="editor">Editor</option><option value="admin">Admin</option></select></label>
              <label>Pagamento<select name="tipo_pagamento" defaultValue={p.tipo_pagamento}><option value="peca">Por peça</option><option value="fixo">Fixo mensal</option></select></label>
              <label>Valor fixo mensal (R$)<input name="valor_fixo" inputMode="decimal" defaultValue={p.valor_fixo ?? 0} /></label>
              <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="ativo" defaultChecked={p.ativo} style={{ width: "auto" }} /> Ativo</label>
              <button className="btn sec">Salvar</button>
            </form>
            {p.tipo_pagamento === "peca" && (
              <>
                <h3>Valor por formato</h3>
                {vs.map((v) => (
                  <div key={v.id} className="row between"><span>{v.formato}: <b>{brl(v.valor)}</b></span>
                    <form action={apagar}><input type="hidden" name="tabela" value="valores_editor" /><input type="hidden" name="id" value={v.id} /><input type="hidden" name="volta" value="/painel/financeiro/equipe" /><Confirm /></form>
                  </div>
                ))}
                <form action={salvarValorEditor} className="form">
                  <input type="hidden" name="editor_id" value={p.id} />
                  <label>Formato (igual ao da grade)<input name="formato" placeholder="Vídeo" required /></label>
                  <label>Valor (R$)<input name="valor" inputMode="decimal" required /></label>
                  <button className="btn sec">Salvar valor</button>
                </form>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
