import "server-only";
import { AwsClient } from "aws4fetch";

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
