import { enviarLink } from "./actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="entrada">
      <div className="lado">
        <div className="brandmark">Rhema</div>
        <h1>Bom trabalho hoje.</h1>
        <p className="muted" style={{ maxWidth: 360 }}>Produção, clientes e financeiro da agência.</p>
      </div>
      <div className="form-lado">
      <form action={enviarLink} className="card login">
        <h2 style={{ fontSize: 22 }}>Entrar na equipe</h2>
        {sp.ok ? (
          <p>Enviamos um link de acesso para o seu e-mail. Abra o e-mail neste aparelho e toque no link.</p>
        ) : (
          <>
            <p className="muted">Digite seu e-mail. Você recebe um link para entrar, sem senha.</p>
            <label>
              E-mail
              <input name="email" type="email" required autoComplete="email" />
            </label>
            {sp.erro === "acesso" && <p className="erro">Este e-mail não tem acesso. Peça um convite à administração.</p>}
            {sp.erro === "envio" && <p className="erro">Não foi possível enviar o link agora. Tente de novo em alguns minutos.</p>}
            <button className="btn full">Receber link de acesso</button>
          </>
        )}
        <a href="/entrar" className="muted" style={{ textAlign: "center" }}>Sou cliente</a>
      </form>
      </div>
    </div>
  );
}
