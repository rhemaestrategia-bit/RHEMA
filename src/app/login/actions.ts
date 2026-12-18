"use server";
import { redirect } from "next/navigation";
import { authClient, db } from "@/lib/db";
import { getStaff } from "@/lib/session";
import { baseUrl } from "@/lib/format";

// Só envia o código para e-mails da equipe (perfil ativo ou convite).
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

export async function enviarLink(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email) redirect("/login");
  if (!(await emailAutorizado(email))) redirect("/login?erro=acesso");
  const sb = await authClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await baseUrl()}/auth/callback`, shouldCreateUser: true },
  });
  if (error) redirect("/login?erro=envio");
  redirect(`/login?email=${encodeURIComponent(email)}`);
}

export async function verificarCodigo(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const token = String(fd.get("codigo") || "").replace(/\D/g, "");
  if (!email || token.length < 6) redirect(`/login?email=${encodeURIComponent(email)}&erro=codigo`);
  const sb = await authClient();
  const { error } = await sb.auth.verifyOtp({ email, token, type: "email" });
  if (error) redirect(`/login?email=${encodeURIComponent(email)}&erro=codigo`);
  const staff = await getStaff();
  if (!staff) {
    await sb.auth.signOut();
    redirect("/login?erro=acesso");
  }
  redirect(staff.papel === "admin" ? "/painel" : "/editor");
}
