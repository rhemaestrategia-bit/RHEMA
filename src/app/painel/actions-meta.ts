"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export async function salvarLigacoesMeta(fd: FormData) {
  await requireAdmin();
  const d = db();
  const ids = fd.getAll("cliente").map(String);
  for (const id of ids) {
    const pagina = String(fd.get(`pg_${id}`) || "");
    const [pageId, igId] = pagina.split("|");
    await d.from("clientes").update({ meta_ad_account: String(fd.get(`ad_${id}`) || "") || null, meta_page_id: pageId || null, instagram_id: igId || null }).eq("id", id);
  }
  revalidatePath("/painel/config");
  redirect("/painel/config?meta=salvo#meta");
}

export async function desconectarMeta() {
  await requireAdmin();
  await db().from("config").update({ meta_token: null, meta_conectado_em: null }).eq("id", 1);
  revalidatePath("/painel/config");
}

export async function salvarTiktokClientes(fd: FormData) {
  await requireAdmin();
  const { usuarioDoLink, sincronizarTiktok } = await import("@/lib/tiktok");
  const d = db();
  for (const id of fd.getAll("cliente").map(String)) {
    const u = usuarioDoLink(String(fd.get(`tt_${id}`) || ""));
    await d.from("clientes").update({ tiktok_usuario: u || null }).eq("id", id);
  }
  await sincronizarTiktok().catch(() => null);
  revalidatePath("/painel/config");
  redirect("/painel/config?aba=integracoes&tiktok=salvo#tiktok");
}
