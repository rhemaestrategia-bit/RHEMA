import "server-only";

/**
 * IA na plataforma: Claude (Anthropic), Gemini (Google) e Muse Spark (Meta Model API).
 * As chaves ficam no Vercel: ANTHROPIC_API_KEY, GEMINI_API_KEY, META_MODEL_API_KEY.
 */
export type Provedor = "claude" | "gemini" | "muse";
export const PROVEDORES: { id: Provedor; nome: string; env: string; modelo: string }[] = [
  { id: "gemini", nome: "Gemini (grátis)", env: "GEMINI_API_KEY", modelo: process.env.GEMINI_MODEL || "gemini-flash-latest" },
  { id: "claude", nome: "Claude", env: "ANTHROPIC_API_KEY", modelo: process.env.CLAUDE_MODEL || "claude-sonnet-5-5" },
];
// Muse (Meta) fica fora por enquanto: o código abaixo continua pronto se um dia voltar.
const MUSE = { id: "muse" as Provedor, env: "META_MODEL_API_KEY", modelo: process.env.MUSE_MODEL || "muse-spark-1.3" };
export const iaLigada = (p: Provedor) => { const x = PROVEDORES.find((y) => y.id === p); return !!x && !!process.env[x.env]; };
export const iasLigadas = () => PROVEDORES.filter((p) => iaLigada(p.id));

const PADRAO_SISTEMA = `Você trabalha na Rhema, agência de social media e produção de vídeo de São Paulo (Conteúdo e Estratégia).
Escreva sempre em português do Brasil, natural, sem clichês de IA, sem hashtags em excesso e sem inventar fatos, números, nomes ou promoções que não estejam no contexto.
Responda só com o texto pedido, sem explicar o que fez.`;

export type Msg = { role: "user" | "assistant"; content: string };

export async function gerarTexto({ prompt, sistema, provedor, maxTokens = 1200, historico }: { prompt: string; sistema?: string; provedor?: Provedor | null; maxTokens?: number; historico?: Msg[] }): Promise<{ texto: string; provedor: Provedor }> {
  maxTokens = Math.max(maxTokens, 1500);
  const ordem: Provedor[] = [provedor, "gemini", "claude"].filter((p, i, a): p is Provedor => !!p && a.indexOf(p) === i) as Provedor[];
  const ligadas = ordem.filter(iaLigada);
  if (!ligadas.length) throw new Error("Nenhuma IA está ligada. Coloque a chave em Configurações → Integrações → Inteligência artificial.");
  // Tenta na ordem; se uma falhar (fora do ar, limite grátis), passa para a próxima.
  let ultimoErro: any;
  for (const p of ligadas) {
    try {
      const r = await chamar(p, { prompt, sistema, maxTokens, historico });
      if (r.texto) return r;
      ultimoErro = new Error(`${p}: resposta vazia`);
    } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro;
}

async function chamar(p: Provedor, { prompt, sistema, maxTokens = 1500, historico }: { prompt: string; sistema?: string; maxTokens?: number; historico?: Msg[] }): Promise<{ texto: string; provedor: Provedor }> {
  const msgs: Msg[] = [...(historico || []), { role: "user", content: prompt }];
  const sys = `${PADRAO_SISTEMA}\n${sistema || ""}`.trim();
  const modelo = (PROVEDORES.find((x) => x.id === p) || MUSE).modelo;
  const sinal = AbortSignal.timeout(25_000);
  if (p === "claude") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: sinal,
      headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: modelo, max_tokens: maxTokens, system: sys, messages: msgs }),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`Claude: ${j?.error?.message || r.status}`);
    return { texto: (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("").trim(), provedor: p };
  }
  if (p === "gemini") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST", signal: sinal,
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: maxTokens * 4 } }),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(`Gemini: ${j?.error?.message || r.status}`);
    return { texto: (j.candidates?.[0]?.content?.parts || []).map((x: any) => x.text || "").join("").trim(), provedor: p };
  }
  const r = await fetch("https://api.meta.ai/v1/chat/completions", {
    method: "POST", signal: sinal,
    headers: { Authorization: `Bearer ${process.env.META_MODEL_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ model: modelo, max_tokens: maxTokens * 3, reasoning_effort: "low", messages: [{ role: "developer", content: sys }, ...msgs] }),
  });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`Muse: ${j?.error?.message || r.status}`);
  return { texto: String(j.choices?.[0]?.message?.content || "").trim(), provedor: p };
}
