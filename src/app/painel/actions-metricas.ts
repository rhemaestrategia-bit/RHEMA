"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { CAMPOS } from "@/lib/metricas";

const lerNum = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const limpo = t.replace(/[R$\s]/g, "");
  const n = Number(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo.replace(/\.(?=\d{3}(\D|$))/g, ""));
  return isFinite(n) ? n : null;
};

export async function salvarMetricas(fd: FormData) {
  await requireAdmin();
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const linha: Record<string, any> = { cliente_id, competencia: `${mes}-01`, destaque: String(fd.get("destaque") || "").trim() || null, atualizado_em: new Date().toISOString() };
  for (const grupo of Object.values(CAMPOS)) for (const [k] of grupo) linha[k] = lerNum(fd.get(k));
  await db().from("metricas").upsert(linha, { onConflict: "cliente_id,competencia" });
  revalidatePath("/painel/metricas");
  redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}`);
}

/** Vendas fechadas pelo tráfego no mês (lançadas pela agência). */
export async function salvarFechados(fd: FormData) {
  await requireAdmin();
  const cliente_id = String(fd.get("cliente_id"));
  const mes = String(fd.get("mes"));
  const d = db();
  const dados = { vendas: lerNum(fd.get("vendas")), faturamento_cliente: lerNum(fd.get("faturamento_cliente")), atualizado_em: new Date().toISOString() };
  const { data: existe } = await d.from("metricas").select("id").eq("cliente_id", cliente_id).eq("competencia", `${mes}-01`).maybeSingle();
  if (existe) await d.from("metricas").update(dados).eq("id", existe.id);
  else await d.from("metricas").insert({ cliente_id, competencia: `${mes}-01`, ...dados });
  revalidatePath("/painel/metricas");
  redirect(`/painel/metricas?cliente=${cliente_id}&mes=${mes}#anuncios`);
}
