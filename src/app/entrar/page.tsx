import MarcaRhema from "@/components/MarcaRhema";
import { redirect } from "next/navigation";
import { entrarComCodigo } from "./actions";
import { getClienteId } from "@/lib/session";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string; c?: string; volta?: string }> }) {
  const sp = await searchParams;
  const volta = sp.volta && sp.volta.startsWith("/app") ? sp.volta : "/app";
  if (await getClienteId()) redirect(volta);
  return (
    <div className="entrada">
      <div className="lado">
        <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
        <h1>Seu conteúdo, em dia.</h1>
        <p className="muted" style={{ maxWidth: 360 }}>Aprove posts, acompanhe a agenda e veja seu financeiro num lugar só.</p>
      </div>
      <div className="form-lado">
        <form action={entrarComCodigo} className="card login">
          <h2 style={{ fontSize: 22 }}>Entrar com código</h2>
          <p className="muted">{volta === "/app/aprovacoes" ? "Entre para ver os posts que esperam sua aprovação." : "Use o código que a Rhema te enviou pelo WhatsApp."}</p>
          <input type="hidden" name="volta" value={volta} />
          <label>
            Código de acesso
            <input name="codigo" defaultValue={sp.c || ""} autoComplete="one-time-code" required
              style={{ textTransform: "uppercase", letterSpacing: 6, fontSize: 22, fontWeight: 700, textAlign: "center" }} />
          </label>
          {sp.erro && <p className="erro">Esse código não existe. Confira a mensagem da Rhema e digite de novo.</p>}
          <button className="btn full">Entrar</button>
          <a href="/login" className="muted" style={{ textAlign: "center" }}>Sou da equipe Rhema</a>
        </form>
      </div>
    </div>
  );
}
