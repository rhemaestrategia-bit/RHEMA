"use server";
import { redirect } from "next/navigation";
import { db, authClient } from "@/lib/db";

export async function criarSenhaPorLink(fd: FormData) {
  const token = String(fd.get("token") || "");
  const senha = String(fd.get("senha") || "");
  const senha2 = String(fd.get("senha2") || "");
  const volta = `/criar-senha/${encodeURIComponent(token)}`;
  if (senha.length < 8) redirect(`${volta}?erro=curta`);
  if (senha !== senha2) redirect(`${volta}?erro=diferente`);

  const d = db();
  const { data: link } = await d.from("links_senha").select("*").eq("token", token).maybeSingle();
  if (!link || link.usado_em || new Date(link.expira_em) < new Date()) redirect(`${volta}?erro=invalido`);
  const email = String(link.email).toLowerCase();

  // Procura a conta existente com este e-mail
  let userId: string | null = null;
  const { data: perfil } = await d.from("perfis").select("id").ilike("email", email).maybeSingle();
  if (perfil?.id) userId = perfil.id;
  if (!userId) {
    for (let page = 1; page <= 10 && !userId; page++) {
      const { data } = await d.auth.admin.listUsers({ page, perPage: 200 });
      const u = (data?.users as any[] | undefined)?.find((x: any) => (x.email || "").toLowerCase() === email);
      if (u) userId = u.id;
      if (!data?.users?.length || data.users.length < 200) break;
    }
  }

  if (userId) {
    const { error } = await d.auth.admin.updateUserById(userId, { password: senha, email_confirm: true });
    if (error) redirect(`${volta}?erro=senha-fraca`);
  } else {
    const { error } = await d.auth.admin.createUser({ email, password: senha, email_confirm: true });
    if (error) redirect(`${volta}?erro=senha-fraca`);
  }

  await d.from("links_senha").update({ usado_em: new Date().toISOString() }).eq("token", token);

  const sb = await authClient();
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) redirect("/login");
  redirect("/painel");
}
