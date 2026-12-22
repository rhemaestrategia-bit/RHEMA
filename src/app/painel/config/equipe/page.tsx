import FotoPerfil from "@/components/FotoPerfil";
import { db } from "@/lib/db";
import { brl, baseUrl, waLink } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import Confirm from "@/components/Confirm";
import { convidar, gerarLinkSenha, salvarPerfil, salvarValorEditor, salvarValoresEditor, apagar, enviarFotoEquipe } from "../../actions";
import { TIPOS_EDICAO } from "@/lib/editor";

export default async function Equipe({ searchParams }: { searchParams: Promise<{ link?: string; para?: string; tel?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const base = await baseUrl();
  const linkSenha = sp.link ? `${base}/criar-senha/${sp.link}` : "";
  const msgSenha = linkSenha ? `Oi, ${(sp.para || "").split(" ")[0]}! 💜 Este é o seu acesso à plataforma da Rhema.\n\nToque no link para criar sua senha (vale 48 horas e só funciona uma vez):\n${linkSenha}\n\nDepois, você entra sempre em ${base}/login com seu e-mail e a senha.` : "";
  const [{ data: perfis }, { data: convites }, { data: valores }] = await Promise.all([
    d.from("perfis").select("*").order("nome"),
    d.from("convites").select("*"),
    d.from("valores_editor").select("*"),
  ]);
  const { data: clientes } = await d.from("clientes").select("id,nome,tipo").neq("status", "encerrado").order("nome");

  return (
    <>
      <h1>Configurações</h1>
      <nav className="subtabs"><a href="/painel/config">Geral</a><a href="/painel/config?aba=integracoes">Integrações</a><a href="/painel/config/equipe" className="on">Equipe</a></nav>
      <div className="row" style={{ gap: 8 }}>
        {(clientes || []).filter((c: any) => c.tipo === "parceira").slice(0, 1).map((c: any) => <a key={c.id} className="btn sec sm" href={`/editor?cliente=${c.id}&de=2026-12-14`} target="_blank">Ver prévia do painel do editor</a>)}
      </div>

      {linkSenha && (
        <section className="card banner">
          <h2>Link para criar senha pronto</h2>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: "8px 0 12px" }}>{msgSenha}</pre>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            <CopyButton text={msgSenha} label="Copiar mensagem" />
            <a className="btn zap" target="_blank" href={waLink(sp.tel || "", msgSenha)}>Enviar no WhatsApp</a>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Convidar pessoa</h2>
        <p className="muted">Convide e depois toque em "Gerar link de senha" para mandar o acesso pelo WhatsApp. Não depende de e-mail.</p>
        <form action={convidar} className="form">
          <label>E-mail<input name="email" type="email" required /></label>
          <label>Nome<input name="nome" /></label>
          <label>Papel<select name="papel"><option value="editor">Editor</option><option value="admin">Admin</option></select></label>
          <button className="btn">Convidar</button>
        </form>
        {(convites || []).filter((c) => !(perfis || []).some((p) => (p.email || "").toLowerCase() === (c.email || "").toLowerCase())).map((c) => (
          <div key={c.email} className="row between">
            <span>{c.nome || c.email} · {c.email} <span className="tag warn">Convite pendente</span></span>
            <div className="row" style={{ gap: 8 }}><form action={gerarLinkSenha}><input type="hidden" name="email" value={c.email} /><input type="hidden" name="nome" value={c.nome || ""} /><button className="btn sec sm">Gerar link de senha</button></form>
            <form action={apagar}><input type="hidden" name="tabela" value="convites" /><input type="hidden" name="id" value={c.email} /><input type="hidden" name="volta" value="/painel/config/equipe" /><Confirm label="Cancelar" /></form>
            </div>
          </div>
        ))}
      </section>

      {(perfis || []).map((p) => {
        const vs = (valores || []).filter((v) => v.editor_id === p.id);
        return (
          <section key={p.id} className="card" id={`p-${p.id}`}>
            <div className="row between"><div className="row" style={{ gap: 14 }}><FotoPerfil action={enviarFotoEquipe} campos={{ id: p.id }} titulo="Trocar foto">{p.foto_url ? <img src={p.foto_url} alt="" className="eq-foto" /> : <span className="eq-foto vazia">{(p.nome || p.email || "?").slice(0, 2).toUpperCase()}</span>}</FotoPerfil><span className="stack" style={{ gap: 2 }}><h2 style={{ margin: 0 }}>{p.nome || p.email}</h2>{!p.foto_url && <small className="apagado">Clique no círculo para pôr a foto</small>}</span></div><div className="row" style={{ gap: 8 }}><form action={gerarLinkSenha}><input type="hidden" name="email" value={p.email} /><input type="hidden" name="nome" value={p.nome || ""} /><button className="btn sec sm">Gerar link de senha</button></form>{p.papel !== "admin" && <a className="btn sec sm" href={`/editor?editor=${p.id}`}>Ver como ele vê</a>}<span className="tag brand">{p.papel === "admin" ? "Admin" : "Editor"}</span></div></div>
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
                <h3>Valor por entrega</h3>
                <form action={salvarValoresEditor} className="form">
                  <input type="hidden" name="editor_id" value={p.id} />
                  {TIPOS_EDICAO.map((t) => (
                    <label key={t.id}>{t.nome} (R$)<input name={`v_${t.id}`} inputMode="decimal" defaultValue={vs.find((v) => v.formato === t.id)?.valor ?? ""} placeholder="0,00" /></label>
                  ))}
                  <button className="btn sec">Salvar valores</button>
                </form>
                <h3>Valor especial por cliente</h3>
                <p className="muted" style={{ marginTop: -6 }}>Quando o cliente tem um valor próprio (ex.: Hora Advogados R$ 25), ele vale para todos os vídeos desse cliente.</p>
                {vs.filter((v) => v.formato.startsWith("cliente:")).map((v) => (
                  <div key={v.id} className="row between"><span>{(clientes || []).find((c) => `cliente:${c.id}` === v.formato)?.nome || "Cliente"}: <b>{brl(v.valor)}</b></span>
                    <form action={apagar}><input type="hidden" name="tabela" value="valores_editor" /><input type="hidden" name="id" value={v.id} /><input type="hidden" name="volta" value="/painel/config/equipe" /><Confirm /></form>
                  </div>
                ))}
                <form action={salvarValorEditor} className="form">
                  <input type="hidden" name="editor_id" value={p.id} />
                  <label>Cliente<select name="formato" required defaultValue=""><option value="" disabled>Escolha</option>{(clientes || []).map((c) => <option key={c.id} value={`cliente:${c.id}`}>{c.nome}</option>)}</select></label>
                  <label>Valor por vídeo (R$)<input name="valor" inputMode="decimal" required /></label>
                  <button className="btn sec">Salvar valor especial</button>
                </form>
                <p className="muted"><a href={`/editor?editor=${p.id}`} target="_blank">Ver o painel dessa pessoa →</a></p>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
