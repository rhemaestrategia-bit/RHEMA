"use client";
import { useState } from "react";
import { avaliarMes } from "@/app/app/actions";

/** Cartão de avaliação mensal: nota de 0 a 10 + comentário opcional. */
export default function AvaliarMes({ mes, nomeMes }: { mes: string; nomeMes: string }) {
  const [nota, setNota] = useState<number | null>(null);
  return (
    <form action={avaliarMes} className="card nps">
      <h2>Como foi seu {nomeMes} com a Rhema?</h2>
      <p className="muted">De 0 a 10, quanto você indicaria a Rhema para um amigo?</p>
      <input type="hidden" name="mes" value={mes} />
      <input type="hidden" name="nota" value={nota ?? ""} />
      <div className="nps-notas">
        {Array.from({ length: 11 }, (_, i) => (
          <button type="button" key={i} onClick={() => setNota(i)} className={`nps-n ${i <= 6 ? "baixo" : i <= 8 ? "medio" : "alto"} ${nota === i ? "on" : ""}`} aria-pressed={nota === i}>{i}</button>
        ))}
      </div>
      <div className="row between apagado" style={{ fontSize: 12 }}><span>Nada provável</span><span>Com certeza</span></div>
      {nota !== null && (
        <>
          <textarea name="comentario" rows={3} placeholder={nota >= 9 ? "O que mais gostou? (opcional)" : "O que podemos melhorar? (opcional)"} />
          <button className="btn">Enviar avaliação</button>
        </>
      )}
    </form>
  );
}
