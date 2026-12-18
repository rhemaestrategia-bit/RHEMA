import { db } from "@/lib/db";
import { baseUrl, dataBR, ETAPAS, hojeISO, waLink } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import { criarTarefa, moverTarefa, atribuirEditor } from "../actions";

export default async function Producao({ searchParams }: { searchParams: Promise<{ cliente?: string; editor?: string; tudo?: string; f?: string }> }) {
  const sp = await searchParams;
  const d = db();
  const hoje = hojeISO();
  const base = await baseUrl();
  let q = d
    .from("tarefas")
    .select("*,cliente:clientes(id,nome,whatsapp,cor),marca:marcas(nome)")
    .order("prazo", { ascending: true, nullsFirst: false });
  if (sp.cliente) q = q.eq("cliente_id", sp.cliente);
  if (sp.editor) q = q.eq("editor_id", sp.editor);
  if (sp.f === "editar") q = q.in("etapa", ["edicao", "ajuste"]);
  if (sp.f === "aprovacao") q = q.eq("etapa", "aprovacao");
  if (sp.f === "revisar") q = q.eq("etapa", "revisao");
  if (sp.f === "atrasados") q = q.lt("prazo", hoje).not("etapa", "in", "(aprovacao,agendado,publicado)");
  if (!sp.tudo) {
    // publicados só dos últimos 15 dias
    const corte = new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10);
    q = q.or(`etapa.neq.publicado,data_publicacao.gte.${corte}`);
  }
  const [{ data: tarefas }, { data: clientes }, { data: editores }, { data: marcas }, { data: servicos }] = await Promise.all([
    q,
    d.from("clientes").select("id,nome").neq("status", "encerrado").order("nome"),
    d.from("perfis").select("id,nome,email").eq("ativo", true).order("nome"),
    d.from("marcas").select("id,nome,cliente_id").order("nome"),
    d.from("servicos").select("id,nome,preco").eq("ativo", true).order("nome"),
  ]);
  const edNome = (id: string | null) => (editores || []).find((e) => e.id === id)?.nome || (editores || []).find((e) => e.id === id)?.email?.split("@")[0];

  return (
    <>
      <div className="row between">
        <h1>Produção</h1>
        <form className="row">
          <select name="cliente" defaultValue={sp.cliente || ""} style={{ width: 200 }}>
            <option value="">Todos os clientes</option>
            {(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <select name="editor" defaultValue={sp.editor || ""} style={{ width: 180 }}>
            <option value="">Todos os editores</option>
            {(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}
          </select>
          {sp.f && <input type="hidden" name="f" value={sp.f} />}
          <button className="btn sec">Filtrar</button>
        </form>
      </div>

      <nav className="subtabs">
        {[["", "Tudo"], ["editar", "Para editar"], ["revisar", "Para revisar"], ["aprovacao", "Aguardando aprovação"], ["atrasados", "Atrasados"]].map(([k, nome]) => {
          const qs = new URLSearchParams({ ...(sp.cliente ? { cliente: sp.cliente } : {}), ...(sp.editor ? { editor: sp.editor } : {}), ...(k ? { f: k } : {}) }).toString();
          return <a key={k} href={`/painel/producao${qs ? `?${qs}` : ""}`} className={(sp.f || "") === k ? "on" : ""}>{nome}</a>;
        })}
      </nav>

      <div className="etapas">
        {ETAPAS.map((et) => {
          const lista = (tarefas || []).filter((t) => t.etapa === et.id);
          return (
            <div key={et.id} className="col">
              <h3><span>{et.nome}</span><span className="muted">{lista.length}</span></h3>
              {lista.map((t: any) => {
                const atrasada = t.prazo && t.prazo < hoje && !["aprovacao", "agendado", "publicado"].includes(t.etapa);
                const link = `${base}/entrar?volta=/app/aprovacoes`;
                return (
                  <div key={t.id} className={`pcard ${atrasada ? "late" : ""}`} style={{ ["--cor" as any]: t.cliente?.cor || "#c9a6f5" }}>
                    <span className="muted row" style={{ gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: 99, background: t.cliente?.cor || "#7c4dbe", display: "inline-block" }} />{t.cliente?.nome}{t.marca && t.marca.nome !== t.cliente?.nome ? ` › ${t.marca.nome}` : ""}</span>
                    <a href={`/painel/tarefas/${t.id}`}><b>{t.titulo}</b></a>
                    <span className="muted">
                      {t.data_publicacao && <>Publica {dataBR(t.data_publicacao, { day: "2-digit", month: "2-digit" })} · </>}
                      {t.prazo && <span style={{ color: atrasada ? "var(--erro)" : undefined }}>prazo {dataBR(t.prazo, { day: "2-digit", month: "2-digit" })}</span>}
                    </span>
                    {t.extra && <span className="tag warn">Extra</span>}
                    <form action={atribuirEditor} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={t.id} />
                      <select name="editor_id" defaultValue={t.editor_id || ""}>
                        <option value="">Sem editor</option>
                        {(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}
                      </select>
                      <button className="btn sec sm">OK</button>
                    </form>
                    <form action={moverTarefa} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={t.id} />
                      <select name="etapa" defaultValue={t.etapa}>
                        {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                      </select>
                      <button className="btn sm">Mover</button>
                    </form>
                    {t.etapa === "aprovacao" && (
                      <div className="row" style={{ gap: 6 }}>
                        <a className="btn zap sm" target="_blank" href={waLink(t.cliente?.whatsapp, `Oi! Tem post novo esperando sua aprovação no app da Rhema 💜 Entre com seu código: ${link}`)}>WhatsApp</a>
                        <CopyButton text={link} label="Link" className="btn sec sm" />
                      </div>
                    )}
                    {t.editor_id && <span className="muted">Editor: {edNome(t.editor_id)}</span>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <a href={sp.tudo ? "/painel/producao" : "/painel/producao?tudo=1"} className="muted">{sp.tudo ? "Esconder publicados antigos" : "Mostrar todos os publicados"}</a>

      <section className="card" id="nova">
        <h2>Nova demanda</h2>
        <form action={criarTarefa} className="form">
          <label>Cliente
            <select name="cliente_id" required defaultValue={sp.cliente || ""}>
              <option value="" disabled>Escolha</option>
              {(clientes || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label>Marca / escola
            <select name="marca_id" defaultValue="">
              <option value="">—</option>
              {(marcas || []).map((m) => <option key={m.id} value={m.id}>{(clientes || []).find((c) => c.id === m.cliente_id)?.nome} › {m.nome}</option>)}
            </select>
          </label>
          <label>Título<input name="titulo" required placeholder="Vídeo Natal" /></label>
          <label>Formato<input name="formato" placeholder="Vídeo, Foto, Carrossel" /></label>
          <label>Redes<input name="redes" placeholder="Instagram + TikTok" /></label>
          <label>Data de publicação<input type="date" name="data_publicacao" /></label>
          <label>Prazo da edição<input type="date" name="prazo" /></label>
          <label>Editor
            <select name="editor_id" defaultValue=""><option value="">—</option>{(editores || []).map((e) => <option key={e.id} value={e.id}>{e.nome || e.email}</option>)}</select>
          </label>
          <label>Serviço (cobrança por demanda)
            <select name="servico_id" defaultValue=""><option value="">—</option>{(servicos || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
          </label>
          <label>Preço p/ cliente (por demanda)<input name="preco_cliente" inputMode="decimal" /></label>
          <label className="wide">Pasta no Drive<input name="drive_url" placeholder="https://drive.google.com/..." /></label>
          <label className="wide">Briefing / roteiro<textarea name="briefing" rows={3} /></label>
          <label style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" name="extra" style={{ width: "auto" }} /> Fora da grade (extra)</label>
          <button className="btn">Criar demanda</button>
        </form>
      </section>
    </>
  );
}
