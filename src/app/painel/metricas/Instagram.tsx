import { postsDoMes, instagramDoMes, capturarStories } from "@/lib/meta";
import { db } from "@/lib/db";
import Janela from "@/components/Janela";
import { importarCsvInstagram } from "../actions-metricas";
import { Upload } from "lucide-react";
import { compacto } from "@/lib/metricas";
import { UserPlus, MousePointerClick, Camera as IgIcon, Heart, MessageCircle, Bookmark, Send, Eye, Trophy } from "lucide-react";

export default async function Instagram({ igId, mes, clienteId, csv }: { igId: string; mes: string; clienteId: string; csv?: { status?: string; importados?: string; ignorados?: string } }) {
  let dados;
  try { dados = await postsDoMes(igId, mes); } catch (e: any) {
    return <div className="vazio-box">Não deu para ler o Instagram agora: {e.message}. Se acabou de liberar, reconecte o Meta em Configurações.</div>;
  }
  const { perfil, posts } = dados;
  const conta = await instagramDoMes(igId, mes).catch(() => ({} as Record<string, number>));
  if (mes === new Date().toISOString().slice(0, 7)) await capturarStories(clienteId, igId).catch(() => 0);
  const [a, m] = mes.split("-").map(Number);
  const { data: stories } = await db().from("stories_ig").select("*").eq("cliente_id", clienteId).gte("publicado_em", `${mes}-01T03:00:00Z`).lt("publicado_em", new Date(Date.UTC(a, m, 1, 3)).toISOString()).order("publicado_em", { ascending: false });
  const st = stories || [];
  const sViews = st.reduce((s2, x) => s2 + (x.views || 0), 0);
  const sAlc = st.reduce((s2, x) => s2 + (x.alcance || 0), 0);
  const sSaidas = st.reduce((s2, x) => s2 + (x.saidas || 0), 0);
  const sResp = st.reduce((s2, x) => s2 + (x.respostas || 0), 0);
  const sVisitas = st.reduce((s2, x) => s2 + (x.visitas_perfil || 0), 0);
  const taxaSaida = sViews ? (sSaidas / sViews) * 100 : 0;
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
        <div className="kpi menta"><span className="rot"><UserPlus />Novos seguidores</span><span className="big">{conta.novos_seguidores != null ? `+${compacto(conta.novos_seguidores)}` : "—"}</span><span className="sub">{conta.deixaram_seguir != null ? `${compacto(conta.deixaram_seguir)} deixaram de seguir · saldo ${(conta.novos_seguidores || 0) - conta.deixaram_seguir >= 0 ? "+" : ""}${compacto((conta.novos_seguidores || 0) - conta.deixaram_seguir)}` : "no mês"}</span></div>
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

      <div className="card-cab" style={{ marginTop: 8 }} id="stories">
        <div><h3>Stories</h3><span className="apagado">salvos todo dia pela plataforma · os antigos você importa pelo CSV</span></div>
        <Janela titulo="Importar stories do Instagram (CSV)" className="btn sec sm" botao={<><Upload />Importar CSV</>}>
          <form action={importarCsvInstagram} className="stack">
            <input type="hidden" name="cliente_id" value={clienteId} /><input type="hidden" name="mes" value={mes} />
            <ol className="muted" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
              <li>No Meta Business Suite, abra <b>Insights → Conteúdo</b>.</li>
              <li>Filtre por <b>Stories</b> e escolha o período.</li>
              <li>Clique em <b>Exportar dados</b> e escolha CSV.</li>
              <li>Envie o arquivo aqui ou cole o conteúdo.</li>
            </ol>
            <a className="btn sec sm" style={{ alignSelf: "flex-start" }} download="modelo-stories-rhema.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFFData;Tipo;Visualizações;Alcance;Respostas;Compartilhamentos;Toques para avançar;Toques para voltar;Saídas;Cliques no link;Visitas ao perfil;Seguimentos\n18/12/2026 18:30;Story;189;148;0;0;105;3;26;0;1;0\n")}`}>Baixar modelo para preencher</a>
            <label>Arquivo CSV<input type="file" name="arquivo" accept=".csv,text/csv" /></label>
            <label>ou cole o conteúdo<textarea name="texto" rows={5} placeholder="Identificação do post,Horário de publicação,Tipo de post,Visualizações,Alcance,..." /></label>
            <label>Como as datas estão no arquivo
              <select name="formato_data" defaultValue="auto"><option value="auto">Descobrir sozinho (padrão do Meta: mês/dia/ano)</option><option value="dmy">dia/mês/ano (modelo da Rhema)</option></select>
            </label>
            <p className="apagado">Entram só as linhas de story. Se um story já estiver salvo, os números dele são atualizados.</p>
            <button className="btn">Importar</button>
          </form>
        </Janela>
      </div>
      {csv?.status === "ok" && <span className="tag ok" style={{ alignSelf: "flex-start" }}>{csv.importados} stories importados{Number(csv.ignorados) ? ` · ${csv.ignorados} linhas que não eram story ficaram de fora` : ""}</span>}
      {csv?.status === "colunas" && <p className="erro">Não achei as colunas de data e visualizações/alcance nesse arquivo. Confira se é a exportação de Conteúdo do Meta Business Suite.</p>}
      {csv?.status === "vazio" && <p className="erro">Envie um arquivo ou cole o conteúdo do CSV.</p>}
      {st.length ? (
        <>
          <div className="kpis">
            <div className="kpi magenta"><span className="rot">Stories no mês</span><span className="big">{st.length}</span><span className="sub">{compacto(sViews)} visualizações</span></div>
            <div className="kpi ceu"><span className="rot">Alcance médio</span><span className="big">{compacto(sAlc / st.length)}</span><span className="sub">por story</span></div>
            <div className={`kpi ${taxaSaida > 12 ? "rosa" : taxaSaida > 7 ? "ambar" : "menta"}`}><span className="rot">Taxa de saída</span><span className="big">{sViews ? `${taxaSaida.toFixed(1)}%` : "—"}</span><span className="sub">{taxaSaida > 12 ? "alta: o começo não está segurando" : taxaSaida > 7 ? "atenção" : "boa retenção"}</span></div>
            <div className="kpi"><span className="rot">Respostas e visitas</span><span className="big">{compacto(sResp)}</span><span className="sub">{compacto(sVisitas)} visitas ao perfil</span></div>
          </div>
          <div className="tablebox">
            <table>
              <thead><tr><th>Publicado</th><th className="num">Visualizações</th><th className="num">Alcance</th><th className="num">Saídas</th><th className="num">Avanços</th><th className="num">Voltas</th><th className="num">Próximo perfil</th><th className="num">Respostas</th><th className="num">Compart.</th><th className="num">Cliques no link</th><th className="num">Visitas ao perfil</th><th className="num">Seguidores ganhos</th></tr></thead>
              <tbody>
                {st.map((x) => {
                  const saida = x.views ? ((x.saidas || 0) / x.views) * 100 : 0;
                  return (
                    <tr key={x.id}>
                      <td>{new Date(x.publicado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} <span className="apagado">· {x.tipo}</span></td>
                      <td className="num"><b>{compacto(x.views || 0)}</b></td>
                      <td className="num">{compacto(x.alcance || 0)}</td>
                      <td className="num"><b style={{ color: saida > 12 ? "var(--rosa)" : saida > 7 ? "var(--ambar)" : "var(--menta)" }}>{x.saidas || 0} · {saida.toFixed(0)}%</b></td>
                      <td className="num">{x.avancos || 0}</td>
                      <td className="num">{x.voltas || 0}</td>
                      <td className="num">{x.proximo || 0}</td>
                      <td className="num">{x.respostas || 0}</td>
                      <td className="num">{x.compart || 0}</td>
                      <td className="num">{x.cliques_link || 0}</td>
                      <td className="num">{x.visitas_perfil || 0}</td>
                      <td className="num">{x.seguidores_ganhos || 0}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : <div className="vazio-box">Nenhum story salvo neste mês ainda. A partir de agora, os stories do ar entram aqui todo dia.</div>}
    </section>
  );
}
