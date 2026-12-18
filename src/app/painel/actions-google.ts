"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  const t = v == null ? "" : String(v).trim();
  return t === "" ? null : t;
};

export async function desconectarGoogle() {
  await requireAdmin();
  await db().from("config").update({ google_refresh_token: null, google_email: null }).eq("id", 1);
  revalidatePath("/painel/config");
}

export async function salvarAgendaGoogle(fd: FormData) {
  await requireAdmin();
  await db().from("config").update({ google_calendar_id: s(fd, "google_calendar_id") || "primary" }).eq("id", 1);
  revalidatePath("/painel/config");
}

const slugify = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function salvarTipoAgendamento(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const nome = s(fd, "nome") || "Reunião";
  const dias = fd.getAll("dias").map((x) => Number(x)).filter((x) => x >= 0 && x <= 6);
  const num = (k: string, pad: number | null) => (s(fd, k) == null ? pad : Number(s(fd, k)));
  const dados: any = {
    nome,
    tipo: s(fd, "tipo") || "reuniao",
    duracao_min: num("duracao_min", 30),
    online: fd.get("online") === "on",
    dias: dias.length ? dias : [1, 2, 3, 4, 5],
    hora_ini: s(fd, "hora_ini") || "09:00",
    hora_fim: s(fd, "hora_fim") || "18:00",
    intervalo_min: num("intervalo_min", 0),
    limite_dia: num("limite_dia", null),
    antecedencia_horas: num("antecedencia_horas", 24),
    para_leads: fd.get("para_leads") === "on",
    descricao: s(fd, "descricao"),
    ativo: fd.getAll("ativo").includes("on"),
  };
  if (id) await db().from("tipos_agendamento").update(dados).eq("id", id);
  else await db().from("tipos_agendamento").insert({ ...dados, slug: `${slugify(nome)}-${Math.random().toString(36).slice(2, 6)}` });
  revalidatePath("/painel/agenda");
}
