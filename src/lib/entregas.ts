/** Episódio completo de podcast (o resto conta como vídeo: reels, cortes, chamadas). */
export const ehPodcast = (t: { formato?: string | null }) => /epis[oó]dio completo|podcast completo/i.test(t.formato || "") || /^podcast$/i.test((t.formato || "").trim());
