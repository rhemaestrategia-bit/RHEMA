import MarcaRhema from "@/components/MarcaRhema";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/db";
import { definirSenha } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function NovaSenha({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sp = await searchParams;
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login?modo=senha-nova");
  const erros: Record<string, string> = { curta: "A senha precisa ter pelo menos 8 caracteres.", diferente: "As duas senhas não são iguais.", "senha-fraca": "Essa senha não foi aceita. Use uma mais forte." };
  return (
    <div className="center">
      <form action={definirSenha} className="card login">
        <div className="brandmark"><MarcaRhema tamanho={26} icone={34} /></div>
        <h2 style={{ fontSize: 22 }}>Crie sua senha</h2>
        <p className="muted">Para {data.user.email}. Depois disso, você entra sempre com e-mail e senha.</p>
        <label>Nova senha (mínimo 8 caracteres)<input name="senha" type="password" minLength={8} required autoComplete="new-password" /></label>
        <label>Repita a senha<input name="senha2" type="password" minLength={8} required autoComplete="new-password" /></label>
        {sp.erro && <p className="erro">{erros[sp.erro]}</p>}
        <button className="btn full">Salvar senha e entrar</button>
      </form>
    </div>
  );
}
