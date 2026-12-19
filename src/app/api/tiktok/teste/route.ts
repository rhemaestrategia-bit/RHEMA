import { NextResponse } from "next/server";
import { getStaff } from "@/lib/session";
import { perfilPublico, videoPublico } from "@/lib/tiktok";

export async function GET(req: Request) {
  const staff = await getStaff();
  if (!staff || staff.papel !== "admin") return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  const u = new URL(req.url);
  try {
    if (u.searchParams.get("e")) {
      const r = await fetch(`https://www.tiktok.com/embed/@${u.searchParams.get("e")}`, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" }, cache: "no-store" });
      const h = await r.text();
      const ids = [...new Set([...h.matchAll(/"id":"(\d{15,})"/g)].map((m) => m[1]))];
      const nd = h.match(/<script id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/) || h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      return NextResponse.json({ status: r.status, tamanho: h.length, ids: ids.slice(0, 20), temPlay: (h.match(/playCount/g) || []).length, trecho: nd ? nd[1].slice(0, 1500) : h.slice(0, 600) });
    }
    if (u.searchParams.get("v")) return NextResponse.json(await videoPublico(u.searchParams.get("v")!));
    return NextResponse.json(await perfilPublico(u.searchParams.get("u") || "tiktok"));
  } catch (e: any) { return NextResponse.json({ erro: e.message }); }
}
