import { NextResponse } from "next/server";
import { getStaff } from "@/lib/session";
import { mesAtual } from "@/lib/format";
import { sincronizarMes } from "@/lib/meta";
import { sincronizarTiktok } from "@/lib/tiktok";

export const maxDuration = 60;

// Chamado todo dia pela Vercel (cron) ou pelo botão "Atualizar do Meta".
export async function GET(req: Request) {
  const cron = process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
  if (!cron) {
    const p = await getStaff();
    if (!p || p.papel !== "admin") return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  }
  const url = new URL(req.url);
  const mes = url.searchParams.get("mes") || mesAtual();
  const r = await sincronizarMes(mes);
  const tiktok = await sincronizarTiktok().catch((e) => ({ erro: e.message }));
  // No começo do mês, fecha também o mês anterior.
  if (cron && new Date().getUTCDate() <= 3) {
    const [a, m] = mes.split("-").map(Number);
    await sincronizarMes(new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7));
  }
  if (url.searchParams.get("volta")) return NextResponse.redirect(new URL(url.searchParams.get("volta")!, req.url));
  return NextResponse.json({ mes, resultado: r, tiktok });
}
