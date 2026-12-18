import { entrarComSenha, enviarCodigo, criarSenhaComCodigo } from "./actions";

const ERROS: Record<string, string> = {
  senha: "E-mail ou senha incorretos. Se é seu primeiro acesso, crie sua senha abaixo.",
  acesso: "Esse e-mail não está cadastrado na equipe. Peça para a administração cadastrar você.",
  envio: "O e-mail não foi enviado agora. Espere alguns minutos e tente de novo.",
  codigo: "Código errado ou vencido. Confira o e-mail mais recente ou peça outro.",
  curta: "A senha precisa ter pelo menos 8 caracteres.",
  diferente: "As duas senhas não são iguais.",
  "senha-fraca": "Essa senha não foi aceita. Use uma mais forte, com letras e números.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ modo?: string; email?: string; e?: string; erro?: string }> }) {
  const sp = await searchParams;
  const erro = sp.erro ? <p className="erro">{ERROS[sp.erro] || "Algo deu errado. Tente de novo."}</p> : null;
  return (
    <div className="entrada">
      <div className="lado">
        <div className="brandmark">Rhema</div>
        <h1>Bom trabalho hoje.</h1>
        <p className="muted" style={{ maxWidth: 360 }}>Produção, clientes e financeiro da agência.</p>
      </div>
      <div className="form-lado">
        {sp.modo !== "senha-nova" ? (
          <form action={entrarComSenha} className="card login">
            <h2 style={{ fontSize: 22 }}>Entrar na equipe</h2>
            <label>E-mail<input name="email" type="email" required autoComplete="email" defaultValue={sp.e || ""} /></label>
            <label>Senha<input name="senha" type="password" required autoComplete="current-password" /></label>
            {erro}
            <button className="btn full">Entrar</button>
            <a href="/login?modo=senha-nova" style={{ textAlign: "center", fontWeight: 600 }}>Primeiro acesso ou esqueci minha senha</a>
            <a href="/entrar" className="muted" style={{ textAlign: "center" }}>Sou cliente</a>
          </form>
        ) : !sp.email ? (
          <form action={enviarCodigo} className="card login">
            <h2 style={{ fontSize: 22 }}>Criar senha</h2>
            <p className="muted">Digite o e-mail cadastrado na Rhema. Você recebe um código para criar sua senha.</p>
            <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
            {erro}
            <button className="btn full">Receber código</button>
            <a href="/login" className="muted" style={{ textAlign: "center" }}>Voltar para entrar com senha</a>
          </form>
        ) : (
          <form action={criarSenhaComCodigo} className="card login">
            <h2 style={{ fontSize: 22 }}>Criar senha</h2>
            <p className="muted">Enviamos um e-mail para <b style={{ color: "#fff" }}>{sp.email}</b>. Digite o código dele e escolha sua senha. Se o e-mail trouxer só um link, toque nele.</p>
            <input type="hidden" name="email" value={sp.email} />
            <label>Código<input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required style={{ letterSpacing: 8, fontSize: 22, fontWeight: 700, textAlign: "center" }} /></label>
            <label>Nova senha (mínimo 8 caracteres)<input name="senha" type="password" minLength={8} required autoComplete="new-password" /></label>
            <label>Repita a senha<input name="senha2" type="password" minLength={8} required autoComplete="new-password" /></label>
            {erro}
            <button className="btn full">Criar senha e entrar</button>
            <a href="/login?modo=senha-nova" className="muted" style={{ textAlign: "center" }}>Pedir outro código</a>
          </form>
        )}
      </div>
    </div>
  );
}
