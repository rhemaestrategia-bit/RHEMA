import { redirect } from "next/navigation";
import { getStaff, getClienteId } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await getClienteId()) redirect("/app");
  const staff = await getStaff();
  if (staff) redirect(staff.papel === "admin" ? "/painel" : "/editor");
  redirect("/entrar");
}
