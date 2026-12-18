import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { dataBR } from "@/lib/format";
import { aprovarPost, pedirAjustePost } from "./actions";

export default async function Aprovacoes() {
  const c = await requireCliente();
  const d = db();
  const [{ data: pend }, { data: recentes }] = await Promise.all([
    d.from("tarefas").select("id,titulo,formato,redes,data_publicacao,legenda,arquivo_url,marca:marcas(nome)").eq("cliente_id", c.id).eq("etapa", "aprovacao").order("data_publicacao", { ascending: true, nullsFirst: false }),
    d.from("tarefas").select("id,titulo,aprovado_em,etapa").eq("cliente_id", c.id).not("aprovado_em", "is", null).order("aprovado_em", { ascending: false }).limit(5),
  ]);
  const parceira = c.tipo === "parceira";

  return (
    <>
      <h1>Aprovar posts</h1>
      <p className="muted">{pend?.length ? `${pend.length} ${pend.length === 1 ? "post esperando" : "posts esperando"} sua aprovação.` : "Nenhum post esperando você agora."}</p>

      {(pend || []).map((t: any, i) => (
        <section key={t.id} className="card">
          <div className="row between">
            <span className="tag warn">{i + 1} de {pend!.length}</span>
            {t.data_publicacao && <span className="muted" style={{ textTransform: "capitalize" }}>{dataBR(t.data_publicacao, { weekday: "short", day: "2-digit", month: "2-digit" })}</span>}
          </div>
          <h2 style={{ fontSize: 20 }}>{t.titulo}</h2>
          <p className="muted">{[parceira ? t.marca?.nome : null, t.formato, t.redes].filter(Boolean).join(", ")}</p>
          {t.arquivo_url ? <a className="btn sec full" href={t.arquivo_url} target="_blank">Ver o conteúdo</a> : <p className="muted">A prévia ainda não foi anexada. Fale com a Rhema se precisar.</p>}
          {t.legenda && <div className="card" style={{ gap: 6 }}><span className="muted">Legenda</span><p style={{ whiteSpace: "pre-wrap" }}>{t.legenda}</p></div>}
          <form action={aprovarPost}><input type="hidden" name="id" value={t.id} /><button className="btn full" style={{ minHeight: 52, fontSize: 16 }}>Aprovar</button></form>
          <details>
            <summary className="btn sec full" style={{ listStyle: "none" }}>Pedir ajuste</summary>
            <form action={pedirAjustePost} className="stack" style={{ gap: 10, marginTop: 10 }}>
              <input type="hidden" name="id" value={t.id} />
              <label>O que você quer mudar?<textarea name="comentario" rows={3} required placeholder="Ex.: trocar a música aos 0:12" /></label>
              <button className="btn full">Enviar pedido de ajuste</button>
            </form>
          </details>
        </section>
      ))}

      {(recentes || []).length > 0 && (
        <section className="card">
          <h2>Aprovados por você</h2>
          {recentes!.map((t) => <div key={t.id} className="linha-item"><span>{t.titulo}</span><span className="tag ok">{dataBR(t.aprovado_em, { day: "2-digit", month: "2-digit" })}</span></div>)}
        </section>
      )}
    </>
  );
}
