import "server-only";
import { AwsClient } from "aws4fetch";
import { createHash } from "crypto";

// Cloudflare R2 (compatível com S3) para vídeos grandes. Fica desligado até as chaves estarem na Vercel.
const conta = process.env.R2_ACCOUNT_ID, chave = process.env.R2_ACCESS_KEY_ID, segredo = process.env.R2_SECRET_ACCESS_KEY;
export const R2_BUCKET = process.env.R2_BUCKET || "rhema-videos";
export const r2Ligado = () => !!(conta && chave && segredo && process.env.R2_PUBLIC_URL);

const cliente = () => new AwsClient({ accessKeyId: chave!, secretAccessKey: segredo!, service: "s3", region: "auto" });
const base = () => `https://${conta}.r2.cloudflarestorage.com/${R2_BUCKET}`;

/** Endereço assinado para o navegador enviar o arquivo direto (vale 1 hora). */
export async function urlEnvioR2(caminho: string, tipo: string) {
  const u = new URL(`${base()}/${caminho}`);
  u.searchParams.set("X-Amz-Expires", "3600");
  const req = await cliente().sign(new Request(u, { method: "PUT", headers: { "content-type": tipo } }), { aws: { signQuery: true } });
  return req.url;
}

export const urlPublicaR2 = (caminho: string) => `${process.env.R2_PUBLIC_URL!.replace(/\/$/, "")}/${caminho}`;

export async function apagarR2(caminhos: string[]) {
  for (const c of caminhos) await cliente().fetch(`${base()}/${c}`, { method: "DELETE" }).catch(() => null);
}

const ORIGENS = ["https://app.rhemaestrategia.com.br", "https://rhema-amber-two.vercel.app", "http://localhost:3000"];

/** Ajusta a regra de CORS do bucket (precisa de chave com permissão de administrador do bucket). */
export async function configurarCorsR2() {
  if (!r2Ligado()) return { ok: false, erro: "R2 não está ligado" };
  const xml = `<?xml version="1.0" encoding="UTF-8"?><CORSConfiguration><CORSRule>${ORIGENS.map((o) => `<AllowedOrigin>${o}</AllowedOrigin>`).join("")}<AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><ExposeHeader>ETag</ExposeHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule></CORSConfiguration>`;
  const headers: Record<string, string> = { "content-type": "application/xml", "content-md5": createHash("md5").update(xml).digest("base64") };
  const r = await cliente().fetch(`${base()}?cors`, { method: "PUT", headers, body: xml });
  const txt = await r.text();
  return { ok: r.ok, status: r.status, resposta: txt.slice(0, 300), origens: ORIGENS };
}
