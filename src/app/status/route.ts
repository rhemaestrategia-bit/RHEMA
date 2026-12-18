import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

// Diagnóstico: mostra só se cada chave existe (nunca o valor) e se o banco responde.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r: Record<string, string> = {
    NEXT_PUBLIC_SUPABASE_URL: url ? "ok" : "FALTANDO",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anon ? "ok" : "FALTANDO",
    SUPABASE_SERVICE_ROLE_KEY: service ? "ok" : "FALTANDO",
    SESSION_SECRET: process.env.SESSION_SECRET ? "ok" : "FALTANDO",
  };
  if (url && service) {
    try {
      const { error } = await createClient(url, service, { auth: { persistSession: false } }).from("config").select("id").limit(1);
      r.banco = error ? `erro: ${error.message}` : "ok";
    } catch (e: any) {
      r.banco = `erro: ${e?.message || "desconhecido"}`;
    }
  }
  return NextResponse.json(r);
}
