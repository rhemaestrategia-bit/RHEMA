import { requireAdmin } from "@/lib/session";
import SideNav from "@/components/SideNav";
import { logoRhema } from "@/lib/marca";
import AtualizarApp from "@/components/AtualizarApp";
import AssistenteIA from "@/components/AssistenteIA";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const p = await requireAdmin();
  return (
    <div className="shell">
      <SideNav nome={p.nome || p.email} foto={(p as any).foto_url || null} logo={await logoRhema().catch(() => null)} />
      <main className="main">{children}</main>
      <AssistenteIA />
      <AtualizarApp versao={process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev"} />
    </div>
  );
}
