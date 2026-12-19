/** Mostra a identidade visual de uma marca/escola: logo, cores e fontes (com prévia). */
export const listaCores = (cores?: string | null) => (cores || "").split(/[\s,;]+/).map((c) => c.trim()).filter((c) => /^#?[0-9a-f]{3,8}$/i.test(c)).map((c) => (c.startsWith("#") ? c : `#${c}`));
const linkFonte = (f: string) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.trim()).replace(/%20/g, "+")}:wght@400;700&display=swap`;

export default function IdentidadeMarca({ m, compacta }: { m: any; compacta?: boolean }) {
  const cores = listaCores(m.cores);
  const fontes = [m.fonte_titulo, m.fonte_texto].filter(Boolean) as string[];
  return (
    <div className="ident">
      {fontes.map((f) => <link key={f} rel="stylesheet" href={linkFonte(f)} />)}
      {cores.length > 0 && <div className="ident-cores">{cores.map((c) => <span key={c} title={c} style={{ background: c }}><em>{c.toUpperCase()}</em></span>)}</div>}
      {m.fonte_titulo && <div className="ident-fonte"><span className="apagado">Títulos</span><b style={{ fontFamily: `'${m.fonte_titulo}', sans-serif`, fontSize: compacta ? 18 : 22 }}>{m.fonte_titulo}</b></div>}
      {m.fonte_texto && <div className="ident-fonte"><span className="apagado">Textos</span><span style={{ fontFamily: `'${m.fonte_texto}', sans-serif` }}>{m.fonte_texto} · Aa Bb Cc 123</span></div>}
      {m.ficha && !compacta && <p className="muted" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{m.ficha}</p>}
      {m.ficha && compacta && <details><summary style={{ cursor: "pointer" }} className="apagado">Regras da marca</summary><p style={{ whiteSpace: "pre-wrap" }}>{m.ficha}</p></details>}
      {!cores.length && !fontes.length && !m.ficha && <span className="apagado">Sem identidade cadastrada ainda.</span>}
    </div>
  );
}
