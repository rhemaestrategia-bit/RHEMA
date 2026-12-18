import { db } from "@/lib/db";
import { salvarConfig } from "../actions";
import { desconectarGoogle, salvarAgendaGoogle } from "../actions-google";
import { googleConfigurado } from "@/lib/google";

export default async function Config({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const sp = await searchParams;
  const { data: c } = await db().from("config").select("*").eq("id", 1).maybeSingle();
  const chaves = googleConfigurado();
  return (
    <>
      <h1>Configurações</h1>
      <nav className="subtabs"><a href="/painel/config" className="on">Geral</a><a href="/painel/catalogo" className="">Catálogo de serviços</a></nav>
      <section className="card">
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

      <section className="card">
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
          <label>Meta de faturamento do ano (R$)<input name="meta_anual" inputMode="decimal" defaultValue={c?.meta_anual ?? ""} /></label>
          <button className="btn">Salvar</button>
        </form>
      </section>
    </>
  );
}
