import { requireAdmin } from "@/lib/session";
import SideNav from "@/components/SideNav";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const p = await requireAdmin();
  return (
    <div className="shell">
      <SideNav nome={p.nome || p.email} />
      <main className="main">{children}</main>
    </div>
  );
}
