import MarcaRhema from "@/components/MarcaRhema";
import { db } from "@/lib/db";
import { criarSenhaPorLink } from "./actions";

export const dynamic = "force-dynamic";

const erros: Record<string, string> = {
  curta: "A senha precisa ter pelo menos 8 caracteres.",
  diferente: "As duas senhas não são iguais.",
  "senha-fraca": "Essa senha não foi aceita. Use uma mais forte.",
  invalido: "Este link já foi usado ou venceu. Peça um novo para quem administra a Rhema.",
};

export default async function CriarSenha({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const { data: link } = await db().from("links_senha").select("email,expira_em,usado_em").eq("token", token).maybeSingle();
  const valido = link && !link.usado_em && new Date(link.expira_em) > new Date();
  return (
    <div className="center">
      {valido ? (
        <form action={criarSenhaPorLink} className="card login">
          <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
          <h2 style={{ fontSize: 22 }}>Crie sua senha</h2>
          <p className="muted">Para {link!.email}. Depois disso, você entra sempre com e-mail e senha.</p>
          <input type="hidden" name="token" value={token} />
          <label>Nova senha (mínimo 8 caracteres)<input name="senha" type="password" minLength={8} required autoComplete="new-password" /></label>
          <label>Repita a senha<input name="senha2" type="password" minLength={8} required autoComplete="new-password" /></label>
          {sp.erro && <p className="erro">{erros[sp.erro]}</p>}
          <button className="btn full">Salvar senha e entrar</button>
        </form>
      ) : (
        <div className="card login">
          <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
          {link?.usado_em ? (
            <>
              <h2 style={{ fontSize: 22 }}>Sua senha já está criada</h2>
              <p className="muted">Este link já foi usado. Entre com o seu e-mail ({link.email}) e a senha que você criou. Se esqueceu a senha, peça um link novo para quem administra a Rhema.</p>
            </>
          ) : (
            <p className="erro">{erros.invalido}</p>
          )}
          <a className="btn full" href="/login">Entrar com e-mail e senha</a>
        </div>
      )}
    </div>
  );
}
