import "server-only";
import { db } from "./db";

/** Foto de perfil da Rhema: o arquivo mais recente em logos/rhema/. */
export async function logoRhema(): Promise<string | null> {
  const d = db();
  const { data } = await d.storage.from("logos").list("rhema", { limit: 1, sortBy: { column: "created_at", order: "desc" } });
  const arq = (data || []).find((f) => f.name && !f.name.startsWith("."));
  if (!arq || arq.name === "removido") return null;
  return d.storage.from("logos").getPublicUrl(`rhema/${arq.name}`).data.publicUrl;
}
