import { NextResponse } from "next/server";
import { getStaff } from "@/lib/session";
import { r2Ligado, urlEnvioR2, urlPublicaR2, apagarR2 } from "@/lib/r2";

// Teste rápido: envia um arquivo pequeno pelo endereço assinado, lê pelo link público e apaga.
export async function GET() {
  const p = await getStaff();
  if (!p || p.papel !== "admin") return NextResponse.json({ erro: "sem acesso" }, { status: 401 });
  if (!r2Ligado()) return NextResponse.json({ ligado: false });
  const caminho = `teste/${Date.now()}.txt`;
  const envio = await fetch(await urlEnvioR2(caminho, "text/plain"), { method: "PUT", headers: { "content-type": "text/plain" }, body: "ok rhema" });
  const leitura = await fetch(urlPublicaR2(caminho), { cache: "no-store" });
  const texto = await leitura.text();
  await apagarR2([caminho]);
  return NextResponse.json({ ligado: true, envio: envio.status, leitura: leitura.status, conteudoOk: texto === "ok rhema" });
}
