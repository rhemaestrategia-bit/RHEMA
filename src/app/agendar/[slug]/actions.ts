"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { horariosLivres, type Tipo } from "@/lib/agendamento";
import { criarEvento } from "@/lib/google";
import { notificar } from "@/lib/notify";
import { dataBR, horaBR } from "@/lib/format";

const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  const t = v == null ? "" : String(v).trim();
  return t === "" ? null : t.slice(0, 500);
};

export async function agendar(fd: FormData) {
  const slug = s(fd, "slug")!;
  const inicio = s(fd, "inicio")!;
  const clienteId = s(fd, "cliente_id");
  const d = db();
  const { data: tipo } = await d.from("tipos_agendamento").select("*").eq("slug", slug).eq("ativo", true).maybeSingle();
  if (!tipo) redirect("/");
  const voltar = `/agendar/${slug}${clienteId ? `?c=${clienteId}&` : "?"}`;
  const cliente = clienteId ? (await d.from("clientes").select("id,nome").eq("id", clienteId).maybeSingle()).data : null;
  if (!cliente && !tipo.para_leads) redirect("/");

  // Confere de novo se o horário continua livre
  const livres = await horariosLivres(tipo as Tipo);
  const slot = livres.find((l) => l.inicio === inicio);
  if (!slot) redirect(`${voltar}erro=1`);

  const nome = s(fd, "nome") || "Contato";
  const email = s(fd, "email");
  const telefone = s(fd, "telefone");
  const marcaId = s(fd, "marca_id");
  const local = tipo.online ? null : s(fd, "local");
  const obs = s(fd, "observacoes");
  const marca = marcaId ? (await d.from("marcas").select("nome").eq("id", marcaId).maybeSingle()).data : null;
  const quem = cliente ? `${cliente.nome}${marca ? ` › ${marca.nome}` : ""}` : nome;
  const titulo = `${tipo.nome} · ${quem}`;

  const ev = await criarEvento({
    titulo: `Rhema · ${titulo}`,
    descricao: [`Agendado pela plataforma Rhema.`, `Contato: ${nome}${telefone ? ` (${telefone})` : ""}`, obs ? `Observações: ${obs}` : ""].filter(Boolean).join("\n"),
    inicio: slot!.inicio,
    fim: slot!.fim,
    local,
    convidados: email ? [email] : [],
    meet: tipo.online,
  });

  const { data: comp } = await d
    .from("compromissos")
    .insert({
      cliente_id: cliente?.id ?? null,
      marca_id: marcaId,
      tipo: tipo.tipo,
      titulo,
      inicio: slot!.inicio,
      fim: slot!.fim,
      local,
      link: ev?.meet || null,
      observacoes: obs,
      contato_nome: nome,
      contato_email: email,
      contato_telefone: telefone,
      google_event_id: ev?.id || null,
      tipo_agendamento_id: tipo.id,
      preco_cliente: tipo.preco_cliente,
    })
    .select("id")
    .single();

  if (!cliente) {
    await d.from("leads").insert({ nome, telefone, email, origem: "Link de agendamento", etapa: "reuniao", observacoes: obs, proximo_contato: slot!.dia });
  }
  await notificar(
    { admins: true },
    { titulo: `📅 Novo agendamento: ${tipo.nome}`, texto: `${quem} · ${dataBR(slot!.inicio, { weekday: "short", day: "2-digit", month: "2-digit" })} às ${horaBR(slot!.inicio)}`, url: "/painel/agenda" }
  );
  if (cliente) await notificar({ cliente: cliente.id }, { titulo: "Agendamento confirmado", texto: `${tipo.nome} · ${dataBR(slot!.inicio, { day: "2-digit", month: "2-digit" })} às ${horaBR(slot!.inicio)}`, url: "/app/agenda" });
  redirect(`${voltar}ok=${comp!.id}`);
}
