import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
/** Versão publicada agora: o app compara com a que está aberta para avisar que tem atualização. */
export function GET() {
  return NextResponse.json({ v: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "dev" }, { headers: { "Cache-Control": "no-store" } });
}
