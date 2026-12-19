"use client";
export default function BotaoImprimir() {
  return <button type="button" onClick={() => window.print()}>Salvar em PDF</button>;
}
