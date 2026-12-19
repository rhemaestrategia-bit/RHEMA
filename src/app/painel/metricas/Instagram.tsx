import { postsDoMes, instagramDoMes } from "@/lib/meta";
import { compacto } from "@/lib/metricas";
import { MousePointerClick, Camera as IgIcon, Heart, MessageCircle, Bookmark, Send, Eye, Trophy } from "lucide-react";

export default async function Instagram({ igId, mes }: { igId: string; mes: string }) {
  let dados;
  try { dados = await postsDoMes(igId, mes); } catch (e: any) {
    return <div className="vazio-box">Não deu para ler o Instagram agora: {e.message}. Se acabou de liberar, reconecte o Meta em Configurações.</div>;
  }
  const { perfil, posts } = dados;
  const conta = await instagramDoMes(igId, mes).catch(() => ({} as Record<string, number>));
  const porTipo = new Map<string, { n: number; inter: number; alc: number }>();
  for (const p of posts) { const t = porTipo.get(p.tipo) || { n: 0, inter: 0, alc: 0 }; t.n++; t.inter += p.interacoes; t.alc += p.alcance; porTipo.set(p.tipo, t); }
  const tipos = [...porTipo.entries()].map(([tipo, v]) => ({ tipo, ...v, media: v.inter / v.n })).sort((a, b) => b.media - a.media);
  const melhorTipo = tipos[0];
  const totalInter = posts.reduce((s, p) => s + p.interacoes, 0);
  const totalAlc = posts.reduce((s, p) => s + p.alcance, 0);

  return (
    <section className="card">
      <div className="card-cab">
        <h2 className="row" style={{ gap: 8 }}>
          {perfil.profile_picture_url ? <img src={perfil.profile_picture_url} alt="" className="avatar" style={{ width: 28, height: 28 }} /> : <IgIcon size={18} />}
          @{perfil.username}
        </h2>
        <span className="apagado">{compacto(perfil.followers_count || 0)} seguidores · {perfil.media_count} posts no perfil</span>
      </div>

      <div className="kpis">
        <div className="kpi magenta"><span className="rot">Posts no mês</span><span className="big">{posts.length}</span><span className="sub">{tipos.map((t) => `${t.n} ${t.tipo.toLowerCase()}`).join(" · ")}</span></div>
        <div className="kpi"><span className="rot">Interações nos posts</span><span className="big">{compacto(totalInter)}</span><span className="sub">{posts.length ? `${compacto(totalInter / posts.length)} por post` : ""}</span></div>
        <div className="kpi ceu"><span className="rot">Alcance somado</span><span className="big">{compacto(totalAlc)}</span><span className="sub">{posts.length ? `${compacto(totalAlc / posts.length)} por post` : ""}</span></div>
        <div className="kpi ambar"><span className="rot"><MousePointerClick />Cliques no link da bio</span><span className="big">{conta.cliques_bio != null ? compacto(conta.cliques_bio) : "—"}</span><span className="sub">{conta.alcance ? `${compacto(conta.alcance)} contas alcançadas no mês` : "no mês"}</span></div>
        {melhorTipo && <div className="kpi menta"><span className="rot"><Trophy />Formato que mais engaja</span><span className="big" style={{ fontSize: 24 }}>{melhorTipo.tipo}</span><span className="sub">{compacto(melhorTipo.media)} interações em média</span></div>}
      </div>

      {posts.length ? (
        <div className="anuncios">
          {posts.slice(0, 12).map((p, i) => (
            <a key={p.id} href={p.link} target="_blank" className="ad" style={{ color: "#fff" }}>
              <div className="img" style={{ aspectRatio: "4 / 5" }}>{p.capa ? <img src={p.capa} alt="" /> : <IgIcon />}</div>
              <div className="info">
                <span className="row between"><b>{i === 0 ? "🏆 " : ""}{p.tipo}</b><span className="apagado">{p.data.slice(8, 10)}/{p.data.slice(5, 7)}</span></span>
                <span className="row" style={{ gap: 10 }}>
                  <span className="row" style={{ gap: 3 }}><Heart size={12} />{compacto(p.curtidas)}</span>
                  <span className="row" style={{ gap: 3 }}><MessageCircle size={12} />{compacto(p.comentarios)}</span>
                  <span className="row" style={{ gap: 3 }}><Bookmark size={12} />{compacto(p.salvos)}</span>
                  <span className="row" style={{ gap: 3 }}><Send size={12} />{compacto(p.compart)}</span>
                </span>
                <span className="apagado row" style={{ gap: 3 }}><Eye size={12} />{compacto(p.views || p.alcance)} {p.views ? "visualizações" : "alcance"}</span>
              </div>
            </a>
          ))}
        </div>
      ) : <div className="vazio-box">Nenhum post neste mês.</div>}
    </section>
  );
}
