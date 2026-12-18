import { requireCliente } from "@/lib/session";
import Tabs from "./Tabs";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireCliente();
  return (
    <>
      <div className="phone">{children}</div>
      <Tabs />
    </>
  );
}
