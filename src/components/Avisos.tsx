import { db } from "@/lib/db";
import { dataBR, horaBR } from "@/lib/format";
import { marcarLidas } from "@/app/notificacoes-actions";

// Lista de avisos (o sininho) da equipe ou do cliente
export default async function Avisos({ perfilId, clienteId, limite = 8 }: { perfilId?: string; clienteId?: string; limite?: number }) {
  let q = db().from("notificacoes").select("*").order("criado_em", { ascending: false }).limit(limite);
  q = perfilId ? q.eq("perfil_id", perfilId) : q.eq("cliente_id", clienteId!);
  const { data } = await q;
  const novas = (data || []).filter((n) => !n.lida).length;
  if (!data?.length) return null;
  return (
    <section className="card">
      <div className="row between">
        <h2>🔔 Avisos {novas > 0 && <span className="tag warn">{novas} novo(s)</span>}</h2>
        {novas > 0 && <form action={marcarLidas}><button className="btn sec sm">Marcar como lidos</button></form>}
      </div>
      {data.map((n) => (
        <a key={n.id} href={n.url || "#"} className="aviso" style={{ opacity: n.lida ? 0.65 : 1 }}>
          <b>{n.titulo}</b>
          {n.texto && <span>{n.texto}</span>}
          <span className="muted">{dataBR(n.criado_em, { day: "2-digit", month: "2-digit" })} {horaBR(n.criado_em)}</span>
        </a>
      ))}
    </section>
  );
}
