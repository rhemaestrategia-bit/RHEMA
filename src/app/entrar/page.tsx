import { entrarComCodigo } from "./actions";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string; c?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="center">
      <form action={entrarComCodigo} className="card login">
        <div className="brandmark">Rhema</div>
        <h2>Acesse sua área</h2>
        <p className="muted">Digite o código que a Rhema te enviou pelo WhatsApp.</p>
        <label>
          Código de acesso
          <input name="codigo" defaultValue={sp.c || ""} autoComplete="one-time-code" required
            style={{ textTransform: "uppercase", letterSpacing: 3, fontSize: 18 }} />
        </label>
        {sp.erro && <p className="erro">Código não encontrado. Confira e tente de novo.</p>}
        <button className="btn full">Entrar</button>
        <a href="/login" className="muted" style={{ textAlign: "center" }}>Sou da equipe Rhema</a>
      </form>
    </div>
  );
}
