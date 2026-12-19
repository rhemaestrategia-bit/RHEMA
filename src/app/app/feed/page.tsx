import { redirect } from "next/navigation";

/** O feed saiu do app: o cronograma fica no Início. */
export default function Feed() {
  redirect("/app#cronograma");
}
