import { redirect } from "next/navigation";

// Links antigos de aprovação levam para dentro do app (com login por código).
export default function AprovarAntigo() {
  redirect("/entrar?volta=/app/aprovacoes");
}
