import QRCode from "qrcode";
import { db } from "@/lib/db";
import { requireCliente } from "@/lib/session";
import { brl, dataBR, hojeISO, nomeMes, waLink } from "@/lib/format";
import { pixCopiaECola } from "@/lib/pix";
import CopyButton from "@/components/CopyButton";
import { contratoDoCliente } from "@/lib/contrato";
import { pixImagem } from "@/lib/marca";

export default async function FinanceiroCliente() {
  const c = await requireCliente();
  const d = db();
  // Só o período do contrato ativo (a partir de jan/2027); cobrança em aberto aparece sempre
  const ct = await contratoDoCliente(c.id).catch(() => null);
  const desde = ct?.inicio && ct.inicio > "2027-01-01" ? ct.inicio.slice(0, 7) + "-01" : "2027-01-01";
  const [{ data: conf }, { data: cobr }] = await Promise.all([
    d.from("config").select("*").eq("id", 1).single(),
    d.from("cobrancas").select("*").eq("cliente_id", c.id).or(`competencia.gte.${desde},status.eq.aberto`).order("competencia", { ascending: false }).limit(24),
  ]);
  const hoje = hojeISO();
  const aberta = (cobr || []).filter((x) => x.status === "aberto").sort((a, b) => a.competencia.localeCompare(b.competencia))[0];
  const codigo =
    aberta && conf?.chave_pix
      ? pixCopiaECola({ chave: conf.chave_pix, tipo: conf.pix_tipo || "cnpj", nome: conf.pix_nome || conf.nome_agencia || "Rhema", cidade: conf.pix_cidade || "Sao Paulo", valor: Number(aberta.valor), identificador: `RHEMA${aberta.competencia.slice(0, 7).replace("-", "")}` })
      : null;
  const pixImg = await pixImagem().catch(() => null);
  const qr = codigo ? await QRCode.toDataURL(codigo, { margin: 1, width: 440, color: { dark: "#2e0f4f", light: "#ffffff" } }) : null;
  const mesTxt = aberta ? nomeMes(aberta.competencia.slice(0, 7)) : "";
  const textoZap = aberta ? `Oi, Rhema! Aqui é ${c.nome}. Segue o comprovante do Pix de ${mesTxt} (${brl(aberta.valor)}). 💜` : "";

  return (
    <>
      <h1>Pagamento</h1>
      <section className="card">
        <span className="muted">Seu plano</span>
        <b style={{ fontSize: 17 }}>{c.tipo === "parceira" ? "Por demanda" : c.plano_nome || "Social media"}</b>
        {c.tipo !== "parceira" && <span className="big">{brl(c.valor_mensal)}<span className="muted"> /mês</span></span>}
        {c.tipo !== "parceira" && <span className="muted">Vencimento todo dia {c.dia_vencimento}</span>}
      </section>

      {aberta ? (
        <section className="card">
          <div className="row between">
            <b>{aberta.descricao || "Mensalidade"} · {mesTxt}</b>
            <span className={`tag ${aberta.vencimento < hoje ? "erro" : "warn"}`}>{aberta.vencimento < hoje ? "Vencida" : `Vence ${dataBR(aberta.vencimento, { day: "2-digit", month: "2-digit" })}`}</span>
          </div>
          <span className="big">{brl(aberta.valor)}</span>
          {codigo || pixImg ? (
            <>
              {pixImg ? <img src={pixImg} alt="QR Code do Pix da Rhema" className="pix-img" /> : qr && <img src={qr} alt="QR Code do Pix" style={{ width: 200, height: 200, borderRadius: 12, alignSelf: "center", background: "#fff", padding: 8 }} />}
              <p className="muted" style={{ textAlign: "center" }}>{pixImg ? `Aponte a câmera do app do banco e digite o valor de ${brl(aberta.valor)}${codigo ? ", ou use o copia e cola, que já vai com o valor" : ""}.` : "Aponte a câmera do app do banco ou use o copia e cola. O valor já vai preenchido."}</p>
              {codigo && <CopyButton text={codigo} label="Copiar Pix copia e cola" className="btn full" />}
              <p className="muted">Chave: {conf?.chave_pix}{conf?.pix_nome ? ` · ${conf.pix_nome}` : ""}</p>
            </>
          ) : (
            <p className="muted">A chave Pix ainda não foi cadastrada. Fale com a Rhema pelo WhatsApp.</p>
          )}
          <a className="btn zap full" target="_blank" href={waLink(conf?.whatsapp_agencia, textoZap)}>💬 Enviar comprovante no WhatsApp</a>
          <p className="muted" style={{ textAlign: "center" }}>A mensagem já vai escrita: é só anexar o comprovante.</p>
        </section>
      ) : (
        <section className="card"><b>Tudo em dia ✓</b><span className="muted">Nenhuma cobrança em aberto.</span></section>
      )}

      <section className="card">
        <h2>Histórico</h2>
        {(cobr || []).map((x) => (
          <div key={x.id} className="row between">
            <span>{nomeMes(x.competencia.slice(0, 7))} · {brl(x.valor)}</span>
            <span className={`tag ${x.status === "pago" ? "ok" : x.vencimento < hoje ? "erro" : "warn"}`}>{x.status === "pago" ? "Pago" : x.vencimento < hoje ? "Vencida" : "Em aberto"}</span>
          </div>
        ))}
        {!cobr?.length && <p className="muted">Sem cobranças ainda.</p>}
      </section>
    </>
  );
}
