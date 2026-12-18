"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { authClient, db } from "@/lib/db";
import { getStaff } from "@/lib/session";
import { baseUrl } from "@/lib/format";

// Só e-mails da equipe (perfil ativo ou convite) recebem acesso.
async function emailAutorizado(email: string) {
  const d = db();
  const { count } = await d.from("perfis").select("id", { count: "exact", head: true });
  if (!count) return true; // primeiro acesso da plataforma: vira a admin
  const [{ data: p }, { data: c }] = await Promise.all([
    d.from("perfis").select("ativo").eq("email", email).maybeSingle(),
    d.from("convites").select("email").eq("email", email).maybeSingle(),
  ]);
  return !!(p?.ativo || c);
}

async function irParaArea() {
  const staff = await getStaff();
  if (!staff) {
    const sb = await authClient();
    await sb.auth.signOut();
    redirect("/login?erro=acesso");
  }
  redirect(staff.papel === "admin" ? "/painel" : "/editor");
}

export async function entrarComSenha(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const senha = String(fd.get("senha") || "");
  const sb = await authClient();
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) redirect(`/login?erro=senha&e=${encodeURIComponent(email)}`);
  await irParaArea();
}

// Primeiro acesso ou esqueci a senha: manda o e-mail com código e link
export async function enviarCodigo(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email) redirect("/login?modo=senha-nova");
  if (!(await emailAutorizado(email))) redirect("/login?modo=senha-nova&erro=acesso");
  const sb = await authClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await baseUrl()}/auth/callback`, shouldCreateUser: true },
  });
  (await cookies()).set("rhema_next", "/nova-senha", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 3600 });
  if (error) redirect(`/login?modo=senha-nova&erro=${error.code === "over_email_send_rate_limit" || error.status === 429 ? "limite" : "envio"}`);
  redirect(`/login?modo=senha-nova&email=${encodeURIComponent(email)}`);
}

export async function criarSenhaComCodigo(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const token = String(fd.get("codigo") || "").replace(/\D/g, "");
  const senha = String(fd.get("senha") || "");
  const volta = `/login?modo=senha-nova&email=${encodeURIComponent(email)}`;
  if (senha.length < 8) redirect(`${volta}&erro=curta`);
  if (senha !== String(fd.get("senha2") || "")) redirect(`${volta}&erro=diferente`);
  const sb = await authClient();
  const { error } = await sb.auth.verifyOtp({ email, token, type: "email" });
  if (error) redirect(`${volta}&erro=codigo`);
  const { error: e2 } = await sb.auth.updateUser({ password: senha });
  if (e2) redirect(`${volta}&erro=senha-fraca`);
  await irParaArea();
}

// Usada pela página /nova-senha (quando a pessoa abre o link do e-mail)
export async function definirSenha(fd: FormData) {
  const senha = String(fd.get("senha") || "");
  if (senha.length < 8) redirect("/nova-senha?erro=curta");
  if (senha !== String(fd.get("senha2") || "")) redirect("/nova-senha?erro=diferente");
  const sb = await authClient();
  const { error } = await sb.auth.updateUser({ password: senha });
  if (error) redirect("/nova-senha?erro=senha-fraca");
  await irParaArea();
}
