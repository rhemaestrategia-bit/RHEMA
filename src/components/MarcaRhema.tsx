/** Símbolo da Rhema (só o ícone, em linha branca) + nome e "Conteúdo e Estratégia" em fonte fina. */
export function IconeRhema({ size = 32, cor = "#fff" }: { size?: number; cor?: string }) {
  return (
    <svg width={size} height={size * 1.1} viewBox="-14 -14 1018 1130" fill="none" stroke={cor} strokeWidth={26} strokeLinejoin="miter" strokeMiterlimit={2} aria-hidden="true">
      <path d="M0 0V1102H990V0" />
      <path d="M0 0L495 1102L990 0" />
      <path d="M8 1102V417A243.5 243.5 0 0 1 495 417V1102" />
      <path d="M495 587L990 170" />
    </svg>
  );
}

export default function MarcaRhema({ tamanho = 22, icone = 30 }: { tamanho?: number; icone?: number }) {
  return (
    <span className="marca-rhema">
      <IconeRhema size={icone} />
      <span className="mr-txt">
        <b style={{ fontSize: tamanho }}>Rhema</b>
        <small style={{ fontSize: Math.max(10, Math.round(tamanho * 0.47)) }}>Conteúdo e Estratégia</small>
      </span>
    </span>
  );
}
