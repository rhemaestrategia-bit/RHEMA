import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dataBR } from "@/lib/format";
import { aprovar, pedirAjuste } from "./actions";

export const dynamic = "force-dynamic";

export default async function Aprovar({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const { data: t } = await db()
    .from("tarefas")
    .select("id,titulo,formato,redes,data_publicacao,legenda,arquivo_url,etapa,aprovado_em,cliente:clientes(nome),marca:marcas(nome)")
    .eq("token_aprovacao", token)
    .maybeSingle();
  if (!t) notFound();
  const tt: any = t;
  const pendente = t.etapa === "aprovacao";

  return (
    <div className="phone" style={{ paddingBottom: 30 }}>
      <div className="brandmark" style={{ fontSize: 22 }}>Rhema</div>
      <h1>Aprovação · {tt.cliente?.nome}</h1>
      <div className="row">
        {t.data_publicacao && <span className="tag">{dataBR(t.data_publicacao, { weekday: "short", day: "2-digit", month: "2-digit" })}</span>}
        {t.redes && <span className="tag">{t.redes}</span>}
        {t.formato && <span className="tag">{t.formato}</span>}
        {tt.marca && tt.marca.nome !== tt.cliente?.nome && <span className="tag">{tt.marca.nome}</span>}
      </div>
      <section className="card">
        <h2>{t.titulo}</h2>
        {t.arquivo_url ? (
          <a className="btn full" href={t.arquivo_url} target="_blank">▶ Ver o conteúdo</a>
        ) : (
          <p className="muted">A prévia será enviada junto com o link.</p>
        )}
        {t.legenda && (
          <>
            <span className="muted">Legenda</span>
            <p style={{ whiteSpace: "pre-wrap" }}>{t.legenda}</p>
          </>
        )}
      </section>

      {sp.ok === "aprovado" && <div className="card ok-card"><b>Post aprovado! 💜</b><span>A equipe Rhema já foi avisada.</span></div>}
      {sp.ok === "ajuste" && <div className="card ok-card"><b>Pedido de ajuste enviado</b><span>A equipe recebeu seu comentário e vai te mandar a nova versão.</span></div>}

      {pendente && !sp.ok && (
        <>
          <form action={aprovar}>
            <input type="hidden" name="token" value={token} />
            <button className="btn full" style={{ minHeight: 54, fontSize: 17 }}>Aprovar</button>
          </form>
          <form action={pedirAjuste} className="card">
            <input type="hidden" name="token" value={token} />
            <label>O que você gostaria de ajustar?<textarea name="comentario" rows={4} required placeholder="Ex.: trocar a música aos 0:12" /></label>
            <button className="btn sec full">Pedir ajuste</button>
          </form>
        </>
      )}
      {!pendente && !sp.ok && (
        <div className="card"><b>{t.aprovado_em ? `Aprovado em ${dataBR(t.aprovado_em)}` : "Este post não está aguardando aprovação."}</b></div>
      )}
      <p className="muted" style={{ textAlign: "center" }}>Rhema · aprovação segura por link</p>
    </div>
  );
}
