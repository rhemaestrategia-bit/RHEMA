import "server-only";

/**
 * IA na plataforma: Claude (Anthropic), Gemini (Google) e Muse Spark (Meta Model API).
 * As chaves ficam no Vercel: ANTHROPIC_API_KEY, GEMINI_API_KEY, META_MODEL_API_KEY.
 */
export type Provedor = "claude" | "gemini" | "muse";
export const PROVEDORES: { id: Provedor; nome: string; env: string; modelo: string }[] = [
  { id: "claude", nome: "Claude", env: "ANTHROPIC_API_KEY", modelo: process.env.CLAUDE_MODEL || "claude-sonnet-5-5" },
  { id: "gemini", nome: "Gemini", env: "GEMINI_API_KEY", modelo: process.env.GEMINI_MODEL || "gemini-flash-latest" },
  { id: "muse", nome: "Muse Spark (Meta)", env: "META_MODEL_API_KEY", modelo: process.env.MUSE_MODEL || "muse-spark-1.3" },
];
export const iaLigada = (p: Provedor) => !!process.env[PROVEDORES.find((x) => x.id === p)!.env];
export const iasLigadas = () => PROVEDORES.filter((p) => iaLigada(p.id));

const PADRAO_SISTEMA = `Você trabalha na Rhema, agência de social media e produção de vídeo de São Paulo (Conteúdo e Estratégia).
Escreva sempre em português do Brasil, natural, sem clichês de IA, sem hashtags em excesso e sem inventar fatos, números, nomes ou promoções que não estejam no contexto.
Responda só com o texto pedido, sem explicar o que fez.`;

export async function gerarTexto({ prompt, sistema, provedor, maxTokens = 1200 }: { prompt: string; sistema?: string; provedor?: Provedor | null; maxTokens?: number }): Promise<{ texto: string; provedor: Provedor }> {
  const ordem: Provedor[] = [provedor, "claude", "gemini", "muse"].filter((p, i, a): p is Provedor => !!p && a.indexOf(p) === i) as Provedor[];
  const p = ordem.find(iaLigada);
  if (!p) throw new Error("Nenhuma IA está ligada. Coloque a chave em Configurações → Integrações → Inteligência artificial.");
  const sys = `${PADRAO_SISTEMA}\n${sistema || ""}`.trim();
  const modelo = PROVEDORES.find((x) => x.id === p)!.modelo;
  const sinal = AbortSignal.timeout(55_000);
  if (p === "claude") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: sinal,
      headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: modelo, max_tokens: maxTokens, system: sys, messages: [{ role: "user", content: prompt }] }),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`Claude: ${j?.error?.message || r.status}`);
    return { texto: (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("").trim(), provedor: p };
  }
  if (p === "gemini") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST", signal: sinal,
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } }),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`Gemini: ${j?.error?.message || r.status}`);
    return { texto: (j.candidates?.[0]?.content?.parts || []).map((x: any) => x.text || "").join("").trim(), provedor: p };
  }
  const r = await fetch("https://api.meta.ai/v1/chat/completions", {
    method: "POST", signal: sinal,
    headers: { Authorization: `Bearer ${process.env.META_MODEL_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ model: modelo, max_tokens: maxTokens, reasoning_effort: "low", messages: [{ role: "developer", content: sys }, { role: "user", content: prompt }] }),
  });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`Muse: ${j?.error?.message || r.status}`);
  return { texto: String(j.choices?.[0]?.message?.content || "").trim(), provedor: p };
}
