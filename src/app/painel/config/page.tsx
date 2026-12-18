import { db } from "@/lib/db";
import { salvarConfig } from "../actions";

export default async function Config() {
  const { data: c } = await db().from("config").select("*").eq("id", 1).maybeSingle();
  return (
    <>
      <h1>Configurações</h1>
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
          <label>Meta de clientes ativos<input name="meta_clientes" type="number" defaultValue={c?.meta_clientes ?? 30} /></label>
          <label>Meta de faturamento do ano (R$)<input name="meta_anual" inputMode="decimal" defaultValue={c?.meta_anual ?? ""} /></label>
          <button className="btn">Salvar</button>
        </form>
      </section>
    </>
  );
}
