"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getStaff, getClienteId } from "@/lib/session";
import { chavesVapid } from "@/lib/notify";

export async function chavePublica() {
  return (await chavesVapid()).pub;
}

export async function salvarInscricao(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const staff = await getStaff();
  const clienteId = staff ? null : await getClienteId();
  if (!staff && !clienteId) return false;
  await db()
    .from("push_inscricoes")
    .upsert(
      { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, perfil_id: staff?.id ?? null, cliente_id: clienteId },
      { onConflict: "endpoint" }
    );
  return true;
}

export async function marcarLidas() {
  const staff = await getStaff();
  const clienteId = staff ? null : await getClienteId();
  const d = db();
  if (staff) await d.from("notificacoes").update({ lida: true }).eq("perfil_id", staff.id).eq("lida", false);
  else if (clienteId) await d.from("notificacoes").update({ lida: true }).eq("cliente_id", clienteId).eq("lida", false);
  revalidatePath("/", "layout");
}
