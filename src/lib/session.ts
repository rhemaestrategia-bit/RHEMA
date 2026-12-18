import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";
import { db, authClient } from "./db";

export type Perfil = {
  id: string;
  email: string;
  nome: string | null;
  papel: "admin" | "editor";
  tipo_pagamento: "peca" | "fixo";
  valor_fixo: number;
  ativo: boolean;
};

// ---------- Equipe ----------
export async function getStaff(): Promise<Perfil | null> {
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  const user = data?.user;
  if (!user?.email) return null;
  const d = db();
  const email = user.email.toLowerCase();
  const { data: perfil } = await d.from("perfis").select("*").eq("id", user.id).maybeSingle();
  if (perfil) return perfil.ativo ? (perfil as Perfil) : null;
  // Mesmo e-mail já cadastrado na equipe (por exemplo, criado direto no Supabase): reconhece a pessoa
  const { data: porEmail } = await d.from("perfis").select("*").eq("email", email).maybeSingle();
  if (porEmail) return porEmail.ativo ? (porEmail as Perfil) : null;

  // Primeiro acesso: o primeiro usuário vira admin; os outros precisam estar em "convites".
  const { count } = await d.from("perfis").select("id", { count: "exact", head: true });
  let papel: "admin" | "editor" | null = null;
  let nome: string | null = null;
  if (!count) papel = "admin";
  else {
    const { data: conv } = await d.from("convites").select("*").eq("email", email).maybeSingle();
    if (conv) {
      papel = conv.papel;
      nome = conv.nome;
    }
  }
  if (!papel) return null;
  const { data: novo } = await d
    .from("perfis")
    .insert({ id: user.id, email, nome, papel })
    .select("*")
    .single();
  await d.from("convites").delete().eq("email", email);
  return novo as Perfil;
}

export async function requireAdmin() {
  const p = await getStaff();
  if (!p) redirect("/login");
  if (p.papel !== "admin") redirect("/editor");
  return p;
}

export async function requireStaff() {
  const p = await getStaff();
  if (!p) redirect("/login");
  return p;
}

// ---------- Cliente (acesso por código) ----------
const COOKIE = "rhema_cliente";

function sign(value: string) {
  const secret = process.env.SESSION_SECRET || "troque-esta-frase";
  return createHmac("sha256", secret).update(value).digest("hex");
}

export async function setClienteSession(clienteId: string) {
  const store = await cookies();
  store.set(COOKIE, `${clienteId}.${sign(clienteId)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function clearClienteSession() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getClienteId(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig) return null;
  const expected = sign(id);
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return id;
}

export async function requireCliente() {
  const id = await getClienteId();
  if (!id) redirect("/entrar");
  const { data } = await db().from("clientes").select("*").eq("id", id).maybeSingle();
  if (!data || data.status === "encerrado") redirect("/entrar");
  return data;
}
