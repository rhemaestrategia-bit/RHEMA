"use client";
import { salvarCobrancaDetalhada } from "@/app/painel/actions";
import { CampoMes, CampoData } from "@/components/Campos";

export default function Imprimir({ clienteId, mes, total, precos, emissao, obs, relatorio }: { clienteId: string; mes: string; total?: number; precos?: { diaria: number; podcast: number; video: number }; emissao: string; obs?: string; relatorio?: boolean }) {
  return (
    <div className="cob-barra">
      <a href="/painel/financeiro?aba=cobrancas" className="cob-voltar">← Financeiro</a>
      <form className="cob-precos">
        <CampoMes name="mes" valor={mes} rotulo="Mês" />
        {precos && <>
          <label>Diária<input name="diaria" defaultValue={precos.diaria} /></label>
          <label>Podcast<input name="podcast" defaultValue={precos.podcast} /></label>
          <label>Vídeo<input name="video" defaultValue={precos.video} /></label>
        </>}
        <CampoData name="emissao" valor={emissao} rotulo="Emissão" />
        <label className="obs">Observação<input name="obs" defaultValue={obs || ""} placeholder="Ex.: esta versão substitui a de 09/12" /></label>
        <button>Atualizar</button>
      </form>
      <div className="cob-acoes">
        <a className="cob-link" href={relatorio ? `/cobranca/${clienteId}?mes=${mes}` : `/relatorio/${clienteId}?mes=${mes}`}>{relatorio ? "Ver cobrança" : "Ver relatório de entregas"}</a>
        {!relatorio && total != null && <form action={salvarCobrancaDetalhada}>
          <input type="hidden" name="cliente_id" value={clienteId} /><input type="hidden" name="mes" value={mes} /><input type="hidden" name="valor" value={total.toFixed(2)} />
          <button>Lançar no financeiro</button>
        </form>}
        <button className="forte" onClick={() => window.print()}>Baixar PDF</button>
      </div>
    </div>
  );
}
