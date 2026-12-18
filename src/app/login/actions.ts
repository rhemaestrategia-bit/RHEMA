"use server";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/db";
import { baseUrl } from "@/lib/format";

export async function enviarLink(fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!email) redirect("/login");
  const sb = await authClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await baseUrl()}/auth/callback` },
  });
  if (error) redirect("/login?erro=envio");
  redirect("/login?ok=1");
}
