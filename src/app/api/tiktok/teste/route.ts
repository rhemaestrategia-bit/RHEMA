import { NextResponse } from "next/server";
import { getStaff } from "@/lib/session";
import { perfilPublico, videoPublico } from "@/lib/tiktok";

export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || staff.papel !== "admin") return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  const u = new URL(req.url);
  try {
    if (u.searchParams.get("v")) return NextResponse.json(await videoPublico(u.searchParams.get("v")!));
    return NextResponse.json(await perfilPublico(u.searchParams.get("u") || "tiktok"));
  } catch (e: any) { return NextResponse.json({ erro: e.message }); }
}
