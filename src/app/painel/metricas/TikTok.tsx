import { db } from "@/lib/db";
import Janela from "@/components/Janela";
import { compacto } from "@/lib/metricas";
import { adicionarVideosTiktok, atualizarTiktok, apagarVideoTiktok } from "../actions-metricas";
import { dataBR } from "@/lib/format";
import Confirm from "@/components/Confirm";
import { Music2, Plus, RefreshCw, Users, Heart, Eye, MessageCircle, Share2, Bookmark, Trophy, Video } from "lucide-react";

export default async function TikTok({ clienteId, usuario, mes, atual, anterior, volta, msg }: { clienteId: string; usuario: string; mes: string; atual?: any; anterior?: any; volta: string; msg?: { ok?: string; falha?: string } }) {
  const [a, m] = mes.split("-").map(Number);
  const { data } = await db().from("tiktok_videos").select("*").eq("cliente_id", clienteId).gte("publicado_em", `${mes}-01T03:00:00Z`).lt("publicado_em", new Date(Date.UTC(a, m, 1, 3)).toISOString()).order("publicado_em", { ascending: false });
  const vs = data || [];
  const eng = (v: any) => v.views ? (((v.curtidas || 0) + (v.comentarios || 0) + (v.compartilhamentos || 0) + (v.salvos || 0)) / v.views) * 100 : 0;
  const tViews = vs.reduce((s, v) => s + (v.views || 0), 0);
  const media = vs.length ? tViews / vs.length : 0;
  const tEng = tViews ? (vs.reduce((s, v) => s + (v.curtidas || 0) + (v.comentarios || 0) + (v.compartilhamentos || 0) + (v.salvos || 0), 0) / tViews) * 100 : 0;
  const melhor = [...vs].sort((x, y) => (y.views || 0) - (x.views || 0))[0];
  const seg = atual?.seguidores_tiktok, segAnt = anterior?.seguidores_tiktok;
  const ganho = seg != null && segAnt != null ? seg - segAnt : null;

  return (
    <section className="card" id="tiktok">
      <div className="card-cab">
        <h2 className="row" style={{ gap: 8 }}><Music2 size={18} />@{usuario}</h2>
        <span className="row" style={{ gap: 6 }}>
          <form action={atualizarTiktok}><input type="hidden" name="volta" value={volta} /><button className="icone-btn sm" title="Atualizar agora" aria-label="Atualizar agora"><RefreshCw /></button></form>
          <Janela titulo="Adicionar vídeos do TikTok" className="btn sec sm" botao={<><Plus />Vídeos</>}>
            <form action={adicionarVideosTiktok} className="stack" style={{ gap: 10 }}>
              <input type="hidden" name="cliente_id" value={clienteId} />
              <input type="hidden" name="volta" value={volta} />
              <p className="muted">Cole os links dos vídeos (um por linha). No TikTok: abrir o vídeo → Compartilhar → Copiar link.</p>
              <textarea name="links" rows={6} placeholder={"https://www.tiktok.com/@usuario/video/123...\nhttps://vm.tiktok.com/..."} required />
              <button className="btn">Adicionar e ler números</button>
            </form>
          </Janela>
        </span>
      </div>
      {msg?.ok && <p className={`tag ${Number(msg.falha) ? "warn" : "ok"}`} style={{ alignSelf: "flex-start" }}>{msg.ok} vídeo(s) adicionado(s){Number(msg.falha) ? ` · ${msg.falha} link(s) não abriram` : ""}</p>}

      <div className="kpis" style={{ marginBottom: 0 }}>
        <div className="kpi"><span className="rot"><Users />Seguidores</span><span className="big">{seg != null ? compacto(seg) : "—"}</span><span className="sub">{ganho != null ? `${ganho >= 0 ? "+" : ""}${compacto(ganho)} no mês` : "começa a comparar no próximo mês"}</span></div>
        <div className="kpi magenta"><span className="rot"><Heart />Curtidas no perfil</span><span className="big">{atual?.tiktok_curtidas != null ? compacto(atual.tiktok_curtidas) : "—"}</span><span className="sub">{atual?.tiktok_videos != null ? `${atual.tiktok_videos} vídeos no perfil` : ""}</span></div>
        <div className="kpi ceu"><span className="rot"><Video />Vídeos no mês</span><span className="big">{vs.length}</span><span className="sub">{vs.length ? `${compacto(Math.round(media))} views em média` : "adicione os links"}</span></div>
        <div className="kpi menta"><span className="rot"><Eye />Views no mês</span><span className="big">{compacto(tViews)}</span><span className="sub">{vs.length ? `${tEng.toFixed(1)}% de engajamento` : "—"}</span></div>
      </div>

      {melhor && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="row" style={{ gap: 6 }}><Trophy size={14} color="#7ee2b8" /> Melhor vídeo: <b>{(melhor.legenda || "sem legenda").slice(0, 60)}</b> com {compacto(melhor.views || 0)} views{media ? ` (${((melhor.views || 0) / media).toFixed(1)}× a média)` : ""}.</p>
          {vs.filter((v) => media && (v.views || 0) < media * 0.5).length > 0 && <p className="row" style={{ gap: 6, color: "#ffc857" }}>{vs.filter((v) => media && (v.views || 0) < media * 0.5).length} vídeo(s) ficaram abaixo da metade da média: vale rever o gancho dos primeiros segundos.</p>}
        </div>
      )}

      {vs.length > 0 ? (
        <div className="tablebox">
          <table>
            <thead><tr><th>Vídeo</th><th>Data</th><th title="Visualizações"><Eye size={14} /></th><th title="Curtidas"><Heart size={14} /></th><th title="Comentários"><MessageCircle size={14} /></th><th title="Compartilhamentos"><Share2 size={14} /></th><th title="Salvos"><Bookmark size={14} /></th><th>Engaj.</th><th></th></tr></thead>
            <tbody>
              {vs.map((v) => {
                const e = eng(v);
                return (
                  <tr key={v.id}>
                    <td style={{ maxWidth: 280 }}><a href={v.url} target="_blank" style={{ color: "#fff" }}>{(v.legenda || "Ver vídeo").slice(0, 70)}</a></td>
                    <td>{v.publicado_em ? dataBR(v.publicado_em, { day: "2-digit", month: "2-digit" }) : "—"}</td>
                    <td><b>{compacto(v.views || 0)}</b></td>
                    <td>{compacto(v.curtidas || 0)}</td>
                    <td>{compacto(v.comentarios || 0)}</td>
                    <td>{compacto(v.compartilhamentos || 0)}</td>
                    <td>{compacto(v.salvos || 0)}</td>
                    <td><span className={`tag ${e >= 6 ? "ok" : e >= 3 ? "warn" : "erro"}`}>{e.toFixed(1)}%</span></td>
                    <td><form action={apagarVideoTiktok}><input type="hidden" name="id" value={v.id} /><Confirm /></form></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <div className="vazio-box">Nenhum vídeo deste mês ainda. Clique em "Vídeos" e cole os links: os números se atualizam sozinhos todo dia.</div>}
    </section>
  );
}
