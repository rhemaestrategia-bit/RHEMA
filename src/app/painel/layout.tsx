import { requireAdmin } from "@/lib/session";
import SideNav from "@/components/SideNav";
import { logoRhema } from "@/lib/marca";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const p = await requireAdmin();
  return (
    <div className="shell">
      <SideNav nome={p.nome || p.email} logo={await logoRhema().catch(() => null)} />
      <main className="main">{children}</main>
    </div>
  );
}
