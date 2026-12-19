import { db } from "@/lib/db";
import { metaDoAno } from "@/lib/format";
import { PROVEDORES, iaLigada } from "@/lib/ia";
import { salvarIaPadrao } from "../actions-ia";
import TestarIA from "@/components/TestarIA";
import { salvarConfig } from "../actions";
import { desconectarGoogle, salvarAgendaGoogle } from "../actions-google";
import { googleConfigurado } from "@/lib/google";
import { contasDeAnuncio, paginas } from "@/lib/meta";
import { salvarLigacoesMeta, desconectarMeta, salvarTiktokClientes } from "../actions-meta";
import Avatar from "@/components/Avatar";
import FotoPerfil from "@/components/FotoPerfil";
import { logoRhema, pixImagem } from "@/lib/marca";
import { enviarLogoRhema, removerLogoRhema, enviarPixImagem, removerPixImagem } from "../actions";

export default async function Config({ searchParams }: { searchParams: Promise<{ google?: string; meta?: string; aba?: string; erro?: string; tiktok?: string }> }) {
  const sp = await searchParams;
  const aba = sp.aba === "integracoes" || sp.google || sp.meta || sp.tiktok ? "integracoes" : "geral";
  const { data: c } = await db().from("config").select("*").eq("id", 1).maybeSingle();
  const chaves = googleConfigurado();
  const logo = await logoRhema();
  const pixImg = await pixImagem().catch(() => null);
  let contas: any[] = [], pags: any[] = [], erroMeta = "";
  if (c?.meta_token) {
    try { [contas, pags] = await Promise.all([contasDeAnuncio(), paginas()]); } catch (e: any) { erroMeta = e.message; }
  }
  const { data: clientesMeta } = await db().from("clientes").select("id,nome,cor,logo_url,meta_ad_account,meta_page_id,instagram_id,tiktok_usuario").neq("status", "encerrado").order("nome");
  return (
    <>
      <h1>Configurações</h1>
      <nav className="subtabs"><a href="/painel/config" className={aba === "geral" ? "on" : ""}>Geral</a><a href="/painel/config?aba=integracoes" className={aba === "integracoes" ? "on" : ""}>Integrações</a><a href="/painel/config/equipe">Equipe</a></nav>
      {aba === "integracoes" && <>
      <section className="card" id="ia">
        <div className="card-cab"><h2>Inteligência artificial</h2><span className="apagado">legendas, roteiros, pautas, análise do mês e mensagens do CRM</span></div>
        <div className="ia-provs">
          {PROVEDORES.map((p) => (
            <div key={p.id} className={`ia-prov ${iaLigada(p.id) ? "on" : ""}`}>
              <b>{p.nome}</b>
              <span className="apagado" style={{ fontSize: 12 }}>{iaLigada(p.id) ? `ligado · ${p.modelo}` : <>desligado · coloque <code>{p.env}</code> no Vercel</>}</span>
              {iaLigada(p.id) && <TestarIA provedor={p.id} />}
            </div>
          ))}
        </div>
        <form action={salvarIaPadrao} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label style={{ minWidth: 240 }}>IA padrão<select name="ia_padrao" defaultValue={c?.ia_padrao === "claude" ? "claude" : "gemini"}>{PROVEDORES.map((p) => <option key={p.id} value={p.id}>{p.nome}{iaLigada(p.id) ? "" : " (desligado)"}</option>)}</select></label>
          <button className="btn sec sm" style={{ alignSelf: "flex-end" }}>Salvar</button>
        </form>
        <p className="apagado" style={{ margin: 0, fontSize: 12.5 }}>Se a IA padrão não responder, a plataforma usa a próxima que estiver ligada.</p>
      </section>
      <section className="card" id="meta">
        <div className="card-cab"><h2>Meta · Facebook e Instagram</h2>{c?.meta_token && <span className={`tag ${c.meta_expira_em && new Date(c.meta_expira_em).getTime() - Date.now() < 10 * 864e5 ? "warn" : "ok"}`}>{c.meta_expira_em ? `Conectado até ${new Date(c.meta_expira_em).toLocaleDateString("pt-BR")}` : "Conectado"}</span>}</div>
        {sp.meta === "ok" && <p className="tag ok" style={{ alignSelf: "flex-start" }}>Meta conectado.</p>}
        {sp.meta === "salvo" && <p className="tag ok" style={{ alignSelf: "flex-start" }}>Ligações salvas.</p>}
        {sp.meta === "erro" && <p className="erro">Não deu para conectar. Tente de novo.</p>}
        {sp.meta === "sem-chave" && <p className="erro">Falta a chave secreta do app (META_APP_SECRET) na Vercel.</p>}
        {!c?.meta_token ? (
          <>
            <p className="muted">Conecte com o Facebook que administra as contas de anúncio dos clientes. A conexão vale cerca de 60 dias. Quando estiver perto de vencer, é só tocar em "Reconectar".</p>
            <a className="btn" href="/api/meta/conectar" style={{ alignSelf: "flex-start" }}>Conectar Meta</a>
          </>
        ) : (
          <>
            {erroMeta && <p className="erro">O Meta respondeu: {erroMeta}</p>}
            <p className="muted">{contas.length} contas de anúncio e {pags.length} páginas encontradas. Ligue cada cliente às contas dele. Os números de anúncio atualizam sozinhos todo dia{c.meta_sincronizado_em ? ` (última vez: ${new Date(c.meta_sincronizado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })})` : ""}.</p>
            <form action={salvarLigacoesMeta} className="stack" style={{ gap: 0 }}>
              {(clientesMeta || []).map((cl) => (
                <div key={cl.id} className="linha-item" style={{ flexWrap: "wrap" }}>
                  <input type="hidden" name="cliente" value={cl.id} />
                  <span className="cli" style={{ minWidth: 180 }}><Avatar c={cl} size={26} /><span>{cl.nome}</span></span>
                  <span className="row" style={{ flex: 1, justifyContent: "flex-end", flexWrap: "nowrap", minWidth: 280 }}>
                    <select name={`ad_${cl.id}`} defaultValue={cl.meta_ad_account || ""} style={{ maxWidth: 240 }}>
                      <option value="">Sem conta de anúncio</option>
                      {contas.map((a) => <option key={a.account_id} value={a.account_id}>{a.name}</option>)}
                    </select>
                    <select name={`pg_${cl.id}`} defaultValue={cl.meta_page_id ? `${cl.meta_page_id}|${cl.instagram_id || ""}` : ""} style={{ maxWidth: 240 }}>
                      <option value="">Sem página / Instagram</option>
                      {pags.map((p) => <option key={p.id} value={`${p.id}|${p.instagram_business_account?.id || ""}`}>{p.name}{p.instagram_business_account?.username ? ` · @${p.instagram_business_account.username}` : ""}</option>)}
                    </select>
                  </span>
                </div>
              ))}
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn">Salvar ligações</button>
                <a className="btn sec" href="/api/meta/sincronizar?volta=/painel/metricas">Atualizar números agora</a>
                <a className="btn sec" href="/api/meta/conectar">Reconectar</a>
              </div>
            </form>
            <form action={desconectarMeta}><button className="btn sec sm">Desconectar</button></form>
          </>
        )}
      </section>

      <section className="card" id="tiktok">
        <div className="card-cab"><h2>TikTok</h2>{sp.tiktok === "salvo" && <span className="tag ok">Salvo e atualizado</span>}</div>
        <p className="muted">Coloque o @ ou o link do perfil público. Todo dia a plataforma lê seguidores, curtidas e vídeos do perfil, e os números de cada vídeo que você adicionar em Métricas.</p>
        <form action={salvarTiktokClientes} className="stack" style={{ gap: 8 }}>
          {(clientesMeta || []).map((cl: any) => (
            <div key={cl.id} className="linha-item">
              <input type="hidden" name="cliente" value={cl.id} />
              <span className="cli"><Avatar c={cl} size={26} /><span>{cl.nome}</span></span>
              <input name={`tt_${cl.id}`} defaultValue={cl.tiktok_usuario ? `@${cl.tiktok_usuario}` : ""} placeholder="@usuario ou tiktok.com/@usuario" style={{ maxWidth: 280 }} />
            </div>
          ))}
          <button className="btn" style={{ alignSelf: "flex-start" }}>Salvar e atualizar</button>
        </form>
      </section>

      <section className="card" id="google">
        <h2>Google Agenda e Drive</h2>
        {sp.google === "ok" && <p className="tag ok" style={{ alignSelf: "flex-start" }}>Conta Google conectada.</p>}
        {sp.google === "erro" && <p className="erro">Não deu para conectar. Tente de novo; se repetir, confira as chaves do Google na Vercel.</p>}
        {!chaves ? (
          <p className="muted">Falta cadastrar as chaves do Google (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET) na Vercel. Sem elas, a agenda e as pastas automáticas ficam desligadas.</p>
        ) : c?.google_refresh_token ? (
          <>
            <p>Conectado como <b>{c.google_email || "conta Google"}</b>. Os agendamentos entram nessa agenda e as pastas são criadas no Drive dessa conta, em "Rhema · Clientes".</p>
            <form action={salvarAgendaGoogle} className="form">
              <label>Agenda usada (deixe "primary" para a principal)<input name="google_calendar_id" defaultValue={c.google_calendar_id || "primary"} /></label>
              <button className="btn sec">Salvar</button>
            </form>
            <form action={desconectarGoogle}><button className="btn sec sm">Desconectar</button></form>
          </>
        ) : (
          <>
            <p className="muted">Conecte a conta Google da Rhema para os agendamentos entrarem direto na agenda e as pastas das peças serem criadas sozinhas no Drive.</p>
            <a className="btn" href="/api/google/conectar" style={{ alignSelf: "flex-start" }}>Conectar conta Google</a>
          </>
        )}
      </section>

      </>}

      {aba === "geral" && <section className="card">
        <h2>Foto de perfil da Rhema</h2>
        <div className="row" style={{ gap: 16, alignItems: "center" }}>
          <FotoPerfil action={enviarLogoRhema}>{logo ? <img src={logo} alt="Rhema" className="avatar" style={{ width: 72, height: 72, objectFit: "cover" }} /> : <span className="avatar ini" style={{ width: 72, height: 72, fontSize: 28, background: "var(--grad)" }}>R</span>}</FotoPerfil>
          <div className="stack" style={{ gap: 6 }}>
            <span className="muted">Aparece no menu da plataforma e no app dos clientes. Clique na foto para trocar.</span>
            {logo && <form action={removerLogoRhema}><button className="btn sec sm">Tirar foto</button></form>}
            {sp.erro === "logo" && <span className="erro">Use uma imagem (PNG ou JPG) de até 4 MB.</span>}
          </div>
        </div>
      </section>}

      {aba === "geral" && <section className="card">
        <h2>Pix e WhatsApp da Rhema</h2>
        <p className="muted">O cliente vê o QR Code e o "copia e cola" já com o valor da mensalidade, e manda o comprovante para este WhatsApp.</p>
        <form action={salvarConfig} className="form">
          <label>Nome da agência<input name="nome_agencia" defaultValue={c?.nome_agencia || "Rhema"} /></label>
          <label>Tipo da chave Pix
            <select name="pix_tipo" defaultValue={c?.pix_tipo || "cnpj"}>
              <option value="cnpj">CNPJ</option><option value="cpf">CPF</option><option value="celular">Celular</option><option value="email">E-mail</option><option value="aleatoria">Aleatória</option>
            </select>
          </label>
          <label>Chave Pix<input name="chave_pix" defaultValue={c?.chave_pix || ""} /></label>
          <label>Nome do recebedor (como no banco)<input name="pix_nome" defaultValue={c?.pix_nome || ""} /></label>
          <label>Cidade do recebedor<input name="pix_cidade" defaultValue={c?.pix_cidade || "Sao Paulo"} /></label>
          <label>WhatsApp da Rhema<input name="whatsapp_agencia" defaultValue={c?.whatsapp_agencia || ""} placeholder="11 99999-9999" /></label>
          <label>CNPJ da Rhema (nota fiscal)<input name="cnpj" defaultValue={c?.cnpj || ""} /></label>
          <label>Código do serviço (nota fiscal)<input name="codigo_servico" defaultValue={c?.codigo_servico || ""} placeholder="Ex.: 17.06" /></label>
          <label className="wide">Descrição padrão do serviço na nota<input name="descricao_servico" defaultValue={c?.descricao_servico || ""} placeholder="Gestão de redes sociais e produção de conteúdo" /></label>
          <label>Meta de clientes ativos<input name="meta_clientes" type="number" defaultValue={c?.meta_clientes ?? 30} /></label>
          {(() => { const a = Number(new Date().toISOString().slice(0, 4)); return [a, a + 1].map((y) => (
            <label key={y}>Meta de faturamento {y} (R$)<input name={`meta_${y}`} inputMode="decimal" defaultValue={metaDoAno(c, String(y)) || ""} placeholder="200.000" /></label>
          )); })()}
          <button className="btn">Salvar</button>
        </form>
      </section>}

      {aba === "geral" && <section className="card">
        <h2>Imagem do Pix (QR Code)</h2>
        <p className="muted">Aparece para o cliente na aba Pagamento, junto com o copia e cola.</p>
        <div className="row" style={{ gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          {pixImg ? <img src={pixImg} alt="QR Code do Pix da Rhema" className="pix-img" style={{ width: 140 }} /> : <span className="vazio-box" style={{ width: 140, height: 140, display: "grid", placeItems: "center" }}>sem imagem</span>}
          <form action={enviarPixImagem} className="row" style={{ flex: 1, minWidth: 240 }}>
            <input type="file" name="pix" accept="image/*" required style={{ flex: 1, minWidth: 180 }} />
            <button className="btn sm">{pixImg ? "Trocar imagem" : "Enviar imagem"}</button>
          </form>
          {pixImg && <form action={removerPixImagem}><button className="btn sec sm">Tirar imagem</button></form>}
        </div>
        {sp.erro === "pix" && <p className="erro">Use uma imagem (PNG ou JPG) de até 4 MB.</p>}
      </section>}
    </>
  );
}
