"use client";
import { salvarCobrancaDetalhada } from "@/app/painel/actions";

export default function Imprimir({ clienteId, mes, total, precos, emissao }: { clienteId: string; mes: string; total: number; precos: { diaria: number; podcast: number; video: number }; emissao: string }) {
  return (
    <div className="cob-barra">
      <a href="/painel/financeiro?aba=cobrancas" className="cob-voltar">← Financeiro</a>
      <form className="cob-precos">
        <label>Mês<input type="month" name="mes" defaultValue={mes} /></label>
        <label>Diária<input name="diaria" defaultValue={precos.diaria} /></label>
        <label>Podcast<input name="podcast" defaultValue={precos.podcast} /></label>
        <label>Vídeo<input name="video" defaultValue={precos.video} /></label>
        <label>Emissão<input type="date" name="emissao" defaultValue={emissao} /></label>
        <button>Atualizar</button>
      </form>
      <div className="cob-acoes">
        <form action={salvarCobrancaDetalhada}>
          <input type="hidden" name="cliente_id" value={clienteId} /><input type="hidden" name="mes" value={mes} /><input type="hidden" name="valor" value={total.toFixed(2)} />
          <button>Lançar no financeiro</button>
        </form>
        <button className="forte" onClick={() => window.print()}>Baixar PDF</button>
      </div>
    </div>
  );
}
