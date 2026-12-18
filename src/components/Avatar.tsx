import { corCliente, iniciais } from "@/lib/format";

type C = { id?: string | null; nome?: string | null; cor?: string | null; logo_url?: string | null } | null | undefined;

/** Foto/logo do cliente; sem logo, as iniciais na cor do cliente. */
export default function Avatar({ c, size = 28 }: { c: C; size?: number }) {
  const cor = corCliente(c);
  const st: React.CSSProperties = { width: size, height: size, fontSize: Math.max(10, size * 0.38), ["--c" as any]: cor };
  if (c?.logo_url) return <img className="avatar" src={c.logo_url} alt="" style={st} />;
  return <span className="avatar ini" style={st} aria-hidden="true">{iniciais(c?.nome)}</span>;
}
