import { requireCliente } from "@/lib/session";
import { dataBR } from "@/lib/format";
import { contratoDoCliente, aceitePendente } from "@/lib/contrato";
import { aceitarCombinados } from "../actions";
import { FileText, Package, ScrollText, ExternalLink, CheckCircle2 } from "lucide-react";

/** Contrato: o documento anexado, a lista de entregáveis e os combinados com aceite. */
export default async function ContratoCliente() {
  const c = await requireCliente();
  const ct = await contratoDoCliente(c.id);
  const pend = aceitePendente(ct);

  return (
    <>
      <a href="/app" className="apagado" style={{ fontSize: 14 }}>‹ Início</a>
      <h1>Contrato</h1>
      {!ct ? <div className="vazio-box">O seu contrato aparece aqui assim que a Rhema anexar.</div> : (
        <>
          {pend && <a href="#combinados" className="banner-aviso"><ScrollText size={18} /><span><b>Leia e aceite os combinados</b><br />Leva um minuto e deixa tudo claro para os dois lados.</span></a>}
          <section className="card">
            <div className="row between">
              <span className="row" style={{ gap: 8 }}><FileText size={18} /><b>{ct.titulo}</b></span>
              <span className="tag ok">Ativo</span>
            </div>
            {ct.drive_url ? <a className="btn full" href={ct.drive_url} target="_blank" rel="noopener"><ExternalLink size={15} /> Abrir contrato</a> : <p className="muted">O documento do contrato ainda não foi anexado.</p>}
          </section>

          {ct.entregaveis_texto?.trim() && (
            <section className="card">
              <h2 className="row" style={{ gap: 8 }}><Package size={18} />Entregáveis do contrato</h2>
              <ul className="ct-lista">{ct.entregaveis_texto.split("\n").map((l: string) => l.replace(/^[-•*\s]+/, "").trim()).filter(Boolean).map((l: string, i: number) => <li key={i}><CheckCircle2 size={15} />{l}</li>)}</ul>
            </section>
          )}

          {ct.combinados?.trim() && (
            <section className="card" id="combinados">
              <h2 className="row" style={{ gap: 8 }}><ScrollText size={18} />Combinados</h2>
              <p className="ct-texto">{ct.combinados}</p>
              {pend ? (
                <form action={aceitarCombinados} className="stack" style={{ gap: 10 }}>
                  <input type="hidden" name="id" value={ct.id} />
                  <label className="row" style={{ gap: 10, alignItems: "flex-start" }}><input type="checkbox" required style={{ width: 20, height: 20, marginTop: 2 }} /><span>Li os combinados e estou de acordo com eles.</span></label>
                  <button className="btn">Li e estou de acordo</button>
                </form>
              ) : (
                <p className="ct-aceito"><CheckCircle2 size={16} /> {ct.aceito_por ? `${ct.aceito_por} confirmou` : "Você confirmou"} em {dataBR(ct.aceito_em)}. Obrigada!</p>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
