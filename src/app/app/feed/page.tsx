import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { limitesMes, mesAtual, nomeMes, statusCliente, dataBR } from "@/lib/format";
import { Film, Image as Foto, GalleryHorizontal, Smartphone, Clapperboard, ChevronLeft, ChevronRight } from "lucide-react";

const icone = (f?: string | null) => {
  const x = (f || "").toLowerCase();
  if (x.includes("carrossel")) return GalleryHorizontal;
  if (x.includes("foto") || x.includes("imagem")) return Foto;
  if (x.includes("story") || x.includes("stories")) return Smartphone;
  if (x.includes("grava")) return Clapperboard;
  return Film;
};
const COR: Record<string, string> = { muted: "#a78bfa", warn: "#ffc857", brand: "#5ecbff", ok: "#7ee2b8" };

function mover(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default async function Feed({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const c = await requireCliente();
  if (c.tipo === "parceira") redirect("/app");
  const sp = await searchParams;
  const mes = sp.mes || mesAtual();
  const { ini, prox } = limitesMes(mes);
  const { data: posts } = await db()
    .from("tarefas")
    .select("id,titulo,formato,redes,etapa,data_publicacao,capa_url,legenda,marca:marcas(nome)")
    .eq("cliente_id", c.id).gte("data_publicacao", ini).lt("data_publicacao", prox)
    .order("data_publicacao", { ascending: false });
  const lista = posts || [];
  const noFeed = lista.filter((p) => !(p.formato || "").toLowerCase().includes("story") && !(p.formato || "").toLowerCase().includes("grava"));
  const formatos = [...new Set(lista.map((p) => p.formato || "Conteúdo"))];

  return (
    <>
      <div className="row between">
        <a href={`/app/feed?mes=${mover(mes, -1)}`} className="icone-btn" aria-label="Mês anterior"><ChevronLeft /></a>
        <div style={{ textAlign: "center" }}><p className="muted">Seu cronograma</p><h1 style={{ textTransform: "capitalize" }}>{nomeMes(mes)}</h1></div>
        <a href={`/app/feed?mes=${mover(mes, 1)}`} className="icone-btn" aria-label="Próximo mês"><ChevronRight /></a>
      </div>

      {lista.length > 0 && (
        <div className="row" style={{ justifyContent: "center", gap: 6 }}>
          {formatos.map((f) => <span key={f} className="tag brand">{lista.filter((p) => (p.formato || "Conteúdo") === f).length} {f.toLowerCase()}</span>)}
        </div>
      )}

      {noFeed.length > 0 ? (
        <div className="feed" aria-label="Prévia do feed">
          {noFeed.map((p) => {
            const st = statusCliente(p.etapa);
            const Ic = icone(p.formato);
            return (
              <a key={p.id} href={st.cls === "warn" ? "/app/aprovacoes" : `#p-${p.id}`} className="post" title={p.titulo}>
                <span className="dt">{p.data_publicacao.slice(8, 10)}/{p.data_publicacao.slice(5, 7)}</span>
                {p.capa_url ? <img src={p.capa_url} alt="" /> : <><Ic /><span className="fmt">{p.formato}</span></>}
                <span className="st" style={{ background: COR[st.cls] || COR.muted }} />
              </a>
            );
          })}
        </div>
      ) : <div className="vazio-box">O cronograma deste mês ainda não foi montado.</div>}

      <div className="legenda" style={{ justifyContent: "center" }}>
        <span><i style={{ background: COR.muted }} />Em produção</span>
        <span><i style={{ background: COR.warn }} />Aguardando você</span>
        <span><i style={{ background: COR.brand }} />Aprovado</span>
        <span><i style={{ background: COR.ok }} />Publicado</span>
      </div>

      {lista.length > 0 && (
        <section className="card" style={{ gap: 0 }}>
          <h2 style={{ marginBottom: 6 }}>O que sai em cada dia</h2>
          {[...lista].reverse().map((p: any) => {
            const st = statusCliente(p.etapa);
            const Ic = icone(p.formato);
            return (
              <div key={p.id} id={`p-${p.id}`} className="linha-item">
                <span className="row" style={{ gap: 10, flexWrap: "nowrap", minWidth: 0 }}>
                  <span className="datebox" style={{ width: 46, height: 46 }}><b style={{ fontSize: 16 }}>{p.data_publicacao.slice(8, 10)}</b>{dataBR(p.data_publicacao, { weekday: "short" }).replace(".", "")}</span>
                  <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <b style={{ fontSize: 14 }} className="row"><Ic size={15} />{p.formato || "Conteúdo"}{p.marca?.nome && p.marca.nome !== c.nome ? ` · ${p.marca.nome}` : ""}</b>
                    <span className="apagado">{p.redes || ""}</span>
                  </span>
                </span>
                <span className={`tag ${st.cls}`}>{st.txt}</span>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
