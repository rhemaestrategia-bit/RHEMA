import { requireCliente } from "@/lib/session";
import Tabs from "./Tabs";
import AtualizarApp from "@/components/AtualizarApp";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const c = await requireCliente();
  return (
    <>
      <div className="phone">{children}</div>
      <Tabs parceira={c.tipo === "parceira"} />
      <AtualizarApp versao={process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev"} />
    </>
  );
}
