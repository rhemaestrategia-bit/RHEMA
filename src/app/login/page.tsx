import { enviarLink, verificarCodigo } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ email?: string; erro?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="entrada">
      <div className="lado">
        <div className="brandmark">Rhema</div>
        <h1>Bom trabalho hoje.</h1>
        <p className="muted" style={{ maxWidth: 360 }}>Produção, clientes e financeiro da agência.</p>
      </div>
      <div className="form-lado">
        {sp.email ? (
          <form action={verificarCodigo} className="card login">
            <h2 style={{ fontSize: 22 }}>Digite o código</h2>
            <p className="muted">Enviamos um código de 6 dígitos para <b style={{ color: "#fff" }}>{sp.email}</b>. Se preferir, toque no link do mesmo e-mail.</p>
            <input type="hidden" name="email" value={sp.email} />
            <label>
              Código
              <input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus
                style={{ letterSpacing: 8, fontSize: 24, fontWeight: 700, textAlign: "center" }} />
            </label>
            {sp.erro === "codigo" && <p className="erro">Código errado ou vencido. Confira o e-mail mais recente ou peça outro.</p>}
            <button className="btn full">Entrar</button>
            <a href="/login" className="muted" style={{ textAlign: "center" }}>Usar outro e-mail ou pedir novo código</a>
          </form>
        ) : (
          <form action={enviarLink} className="card login">
            <h2 style={{ fontSize: 22 }}>Entrar na equipe</h2>
            <p className="muted">Digite o e-mail cadastrado na Rhema. Você recebe um código para entrar, sem senha.</p>
            <label>
              E-mail
              <input name="email" type="email" required autoComplete="email" />
            </label>
            {sp.erro === "acesso" && <p className="erro">Esse e-mail não tem acesso à equipe. Peça para a administração cadastrar você.</p>}
            {sp.erro === "envio" && <p className="erro">O código não foi enviado agora. Espere alguns minutos e tente de novo.</p>}
            <button className="btn full">Receber código</button>
            <a href="/entrar" className="muted" style={{ textAlign: "center" }}>Sou cliente</a>
          </form>
        )}
      </div>
    </div>
  );
}
