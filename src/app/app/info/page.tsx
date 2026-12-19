import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { baseUrl, dataBR, waLink } from "@/lib/format";
import { contratoDoCliente, aceitePendente } from "@/lib/contrato";
import { aceitarCombinados } from "../actions";
import CopyButton from "@/components/CopyButton";
import GuiaApp from "@/components/GuiaApp";
import { BotaoRecarregar } from "@/components/AtualizarApp";
import { KeyRound, MessagesSquare, FileText, Package, ScrollText, ExternalLink, CheckCircle2, MessageCircle, LogOut } from "lucide-react";

/** Info: tudo o que o cliente consulta de vez em quando, num lugar só. */
export default async function Info() {
  const c = await requireCliente();
  const [ct, { data: conf }, base] = await Promise.all([
    contratoDoCliente(c.id).catch(() => null),
    db().from("config").select("whatsapp_agencia,nome_agencia").eq("id", 1).maybeSingle(),
    baseUrl(),
  ]);
  const pend = aceitePendente(ct);
  const link = `${base}/acesso/${c.codigo_acesso}`;
  const entregaveis = (ct?.entregaveis_texto || "").split("\n").map((l: string) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean);

  return (
    <>
      <h1>Info</h1>

      <section className="info-codigo">
        <span className="row" style={{ gap: 8 }}><KeyRound size={16} />Seu código de acesso</span>
        <b>{c.codigo_acesso}</b>
        <small>Use para entrar no app em outro celular ou computador.</small>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          <CopyButton text={c.codigo_acesso} label="Copiar código" className="btn sec sm" />
          <CopyButton text={link} label="Copiar link de acesso" className="btn sec sm" />
        </div>
      </section>

      <div className="info-botoes">
        {c.grupo_whatsapp && <a className="info-botao zap" href={c.grupo_whatsapp} target="_blank" rel="noopener"><MessagesSquare size={20} /><span><b>Grupo no WhatsApp</b><small>Recados do dia a dia com a equipe</small></span></a>}
        {conf?.whatsapp_agencia && <a className="info-botao" href={waLink(conf.whatsapp_agencia, `Oi, Rhema! Aqui é ${c.contato_nome || c.nome}.`)} target="_blank" rel="noopener"><MessageCircle size={20} /><span><b>Falar com a Rhema</b><small>Mensagem direta</small></span></a>}
      </div>

      <section className="card">
        <div className="row between">
          <h2 className="row" style={{ gap: 8, margin: 0 }}><FileText size={18} />Contrato</h2>
          {ct && <span className="tag ok">Ativo</span>}
        </div>
        {!ct ? <p className="muted">O seu contrato aparece aqui assim que a Rhema anexar.</p> : ct.drive_url ? <a className="btn full" href={ct.drive_url} target="_blank" rel="noopener"><ExternalLink size={15} /> Abrir contrato</a> : <p className="muted">O documento ainda não foi anexado.</p>}
        {entregaveis.length > 0 && (
          <>
            <h3 className="row" style={{ gap: 8, margin: "6px 0 0", fontSize: 15 }}><Package size={16} />Entregáveis</h3>
            <ul className="ct-lista">{entregaveis.map((l: string, i: number) => <li key={i}><CheckCircle2 size={15} />{l}</li>)}</ul>
          </>
        )}
      </section>

      {ct?.combinados?.trim() && (
        <section className="card" id="combinados">
          <div className="row between">
            <h2 className="row" style={{ gap: 8, margin: 0 }}><ScrollText size={18} />Combinados</h2>
            {pend ? <span className="tag warn">Falta aceitar</span> : <span className="tag ok">Aceito</span>}
          </div>
          {pend ? (
            <>
              <p className="ct-texto">{ct.combinados}</p>
              <form action={aceitarCombinados} className="stack" style={{ gap: 10 }}>
                <input type="hidden" name="id" value={ct.id} />
                <label className="row" style={{ gap: 10, alignItems: "flex-start" }}><input type="checkbox" required style={{ width: 20, height: 20, marginTop: 2 }} /><span>Li os combinados e estou de acordo com eles.</span></label>
                <button className="btn">Li e estou de acordo</button>
              </form>
            </>
          ) : (
            <>
              <p className="ct-aceito"><CheckCircle2 size={16} /> {ct.aceito_por ? `${ct.aceito_por} confirmou` : "Você confirmou"} em {dataBR(ct.aceito_em)}.</p>
              <details><summary className="apagado" style={{ cursor: "pointer" }}>Ler os combinados</summary><p className="ct-texto" style={{ marginTop: 10 }}>{ct.combinados}</p></details>
            </>
          )}
        </section>
      )}

      <GuiaApp />
      <BotaoRecarregar rotulo="Recarregar e buscar atualização" />
      <a href="/sair" className="apagado row" style={{ gap: 6, justifyContent: "center" }}><LogOut size={15} />Sair do app</a>
    </>
  );
}
