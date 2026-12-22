import "server-only";
import { db } from "./db";

// Integração com Google Agenda e Drive (conta da Rhema).
// Escopos: identificar o e-mail, ler horários ocupados, criar eventos e criar pastas/arquivos do próprio app no Drive.
export const ESCOPOS = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/drive.readonly",
].join(" ");

export const googleConfigurado = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export function urlAutorizacao(redirectUri: string, state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: ESCOPOS,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function trocarCodigo(code: string, redirectUri: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!r.ok) throw new Error(`Google token: ${r.status} ${await r.text()}`);
  return (await r.json()) as { access_token: string; refresh_token?: string; id_token?: string };
}

let cache: { token: string; ate: number } | null = null;

export async function googleConectado() {
  const { data } = await db().from("config").select("google_refresh_token,google_email").eq("id", 1).single();
  return data?.google_refresh_token ? { email: data.google_email as string | null } : null;
}

export async function tokenAcesso(): Promise<string | null> {
  if (!googleConfigurado()) return null;
  if (cache && cache.ate > Date.now() + 60_000) return cache.token;
  const { data } = await db().from("config").select("google_refresh_token").eq("id", 1).single();
  if (!data?.google_refresh_token) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: data.google_refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!r.ok) {
    console.error("google refresh", r.status, await r.text());
    return null;
  }
  const j = await r.json();
  cache = { token: j.access_token, ate: Date.now() + (j.expires_in || 3600) * 1000 };
  return cache.token;
}

async function g(url: string, init: RequestInit = {}) {
  const tk = await tokenAcesso();
  if (!tk) return null;
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${tk}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) {
    console.error("google api", url, r.status, await r.text());
    return null;
  }
  return r.status === 204 ? {} : r.json();
}

async function calendarId() {
  const { data } = await db().from("config").select("google_calendar_id").eq("id", 1).single();
  return data?.google_calendar_id || "primary";
}

// ---------- Agenda ----------
export async function horariosOcupados(inicio: string, fim: string): Promise<{ start: string; end: string }[] | null> {
  const cal = await calendarId();
  const j: any = await g("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    body: JSON.stringify({ timeMin: inicio, timeMax: fim, timeZone: "America/Sao_Paulo", items: [{ id: cal }] }),
  });
  if (!j) return null;
  return j.calendars?.[cal]?.busy || [];
}

export async function criarEvento(ev: { titulo: string; descricao?: string; inicio: string; fim: string; local?: string | null; convidados?: string[]; meet?: boolean }) {
  const cal = await calendarId();
  const corpo: any = {
    summary: ev.titulo,
    description: ev.descricao || "",
    start: { dateTime: ev.inicio, timeZone: "America/Sao_Paulo" },
    end: { dateTime: ev.fim, timeZone: "America/Sao_Paulo" },
    location: ev.local || undefined,
    attendees: (ev.convidados || []).filter(Boolean).map((email) => ({ email })),
    reminders: { useDefault: true },
  };
  if (ev.meet) corpo.conferenceData = { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } };
  const j: any = await g(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events?sendUpdates=all&conferenceDataVersion=1`, {
    method: "POST",
    body: JSON.stringify(corpo),
  });
  if (!j) return null;
  return { id: j.id as string, meet: (j.hangoutLink as string) || null, link: j.htmlLink as string };
}

export async function apagarEvento(id: string) {
  const cal = await calendarId();
  await g(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events/${id}?sendUpdates=all`, { method: "DELETE" });
}

export type EventoGoogle = { id: string; titulo: string; inicio: string; diaInteiro: boolean; local?: string; link?: string; meet?: string };
export async function eventosDoPeriodo(inicio: string, fim: string): Promise<EventoGoogle[] | null> {
  const cal = await calendarId();
  const p = new URLSearchParams({ timeMin: inicio, timeMax: fim, singleEvents: "true", orderBy: "startTime", maxResults: "250", timeZone: "America/Sao_Paulo" });
  const j: any = await g(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal)}/events?${p}`);
  if (!j) return null;
  return (j.items || []).filter((e: any) => e.status !== "cancelled").map((e: any) => ({
    id: e.id, titulo: e.summary || "(sem título)", inicio: e.start?.dateTime || `${e.start?.date}T12:00:00-03:00`, diaInteiro: !e.start?.dateTime,
    local: e.location, link: e.htmlLink, meet: e.hangoutLink,
  }));
}

// ---------- Drive ----------
async function criarPasta(nome: string, pai?: string | null) {
  const j: any = await g("https://www.googleapis.com/drive/v3/files?fields=id,webViewLink", {
    method: "POST",
    body: JSON.stringify({ name: nome, mimeType: "application/vnd.google-apps.folder", parents: pai ? [pai] : undefined }),
  });
  return j ? { id: j.id as string, url: j.webViewLink as string } : null;
}

async function acharPasta(nome: string, pai: string) {
  const q = `name = '${nome.replace(/'/g, "\\'")}' and '${pai}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const j: any = await g(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,webViewLink)`);
  const f = j?.files?.[0];
  return f ? { id: f.id as string, url: f.webViewLink as string } : null;
}

async function pastaRaiz() {
  const d = db();
  const { data } = await d.from("config").select("drive_raiz_id").eq("id", 1).single();
  if (data?.drive_raiz_id) return data.drive_raiz_id as string;
  const p = await criarPasta("Rhema · Clientes");
  if (!p) return null;
  await d.from("config").update({ drive_raiz_id: p.id }).eq("id", 1);
  return p.id;
}

async function pastaCliente(clienteId: string) {
  const d = db();
  const { data: c } = await d.from("clientes").select("nome,drive_pasta_id").eq("id", clienteId).single();
  if (!c) return null;
  if (c.drive_pasta_id) return c.drive_pasta_id as string;
  const raiz = await pastaRaiz();
  if (!raiz) return null;
  const p = (await acharPasta(c.nome, raiz)) || (await criarPasta(c.nome, raiz));
  if (!p) return null;
  await d.from("clientes").update({ drive_pasta_id: p.id, drive_url: `https://drive.google.com/drive/folders/${p.id}` }).eq("id", clienteId);
  return p.id;
}

// Cria Cliente / AAAA-MM / Peça com Bruto e Editado. Devolve o link da pasta da peça.
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/**
 * Pastas de um post no Drive da Rhema:
 *   Cliente / Vídeos / 01 · Janeiro 2027 / Reels 1 · 06-01 / Exportação
 * "Material para editar" = a pasta do vídeo (os brutos vão nela); "Exportação" = onde o editor salva o editado.
 */
export async function pastaDaTarefa(t: { id?: string; cliente_id: string; titulo: string; formato?: string | null; data_publicacao?: string | null }, cacheMes: Map<string, string> = new Map()): Promise<{ url: string; material: string; exportar: string | null } | null> {
  try {
    const cli = await pastaCliente(t.cliente_id);
    if (!cli) return null;
    const dataPub = t.data_publicacao || new Date().toISOString().slice(0, 10);
    const mes = dataPub.slice(0, 7);
    const chave = `${t.cliente_id}|${mes}`;
    let pm = cacheMes.get(chave);
    if (!pm) {
      const videos = (await acharPasta("Vídeos", cli)) || (await criarPasta("Vídeos", cli));
      if (!videos) return null;
      const nomeMesPasta = `${mes.slice(5, 7)} · ${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
      const p = (await acharPasta(nomeMesPasta, videos.id)) || (await criarPasta(nomeMesPasta, videos.id));
      if (!p) return null;
      pm = p.id;
      cacheMes.set(chave, pm);
    }
    // Nome do vídeo: formato + número do post no mês (o mesmo "Post N" do cronograma) + dia
    let nome = `${t.formato || "Vídeo"} · ${dataPub.slice(8, 10)}-${dataPub.slice(5, 7)}`;
    if (t.id) {
      const { ini, prox } = limitesMesSimples(mes);
      const { data: doMes } = await db().from("tarefas").select("id,titulo,formato,data_publicacao,cliente_id,criado_em").eq("cliente_id", t.cliente_id).gte("data_publicacao", ini).lt("data_publicacao", prox);
      const { numeracaoDoMes } = await import("./numeracao");
      const n = (await numeracaoDoMes((doMes || []) as any[])).get(t.id);
      if (n) nome = `${(t.formato || "Vídeo").replace(" (anúncio)", "")} ${n.split("/")[0]} · ${dataPub.slice(8, 10)}-${dataPub.slice(5, 7)}`;
    }
    const video = (await acharPasta(nome, pm)) || (await criarPasta(nome, pm));
    if (!video) return null;
    const exp = (await acharPasta("Exportação", video.id)) || (await criarPasta("Exportação", video.id));
    return { url: video.url, material: video.url, exportar: exp?.url || null };
  } catch (e) {
    console.error("drive", e);
    return null;
  }
}

function limitesMesSimples(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return { ini: `${mes}-01`, prox: new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10) };
}


/** Lista o que está dentro de uma pasta do Drive (precisa do escopo de leitura). */
export async function filhosDaPasta(pastaId: string): Promise<{ id: string; name: string; mimeType: string; size?: string }[]> {
  const tk = await tokenAcesso();
  if (!tk) throw new Error("Google não conectado");
  const out: any[] = [];
  let pageToken = "";
  do {
    const q = new URLSearchParams({ q: `'${pastaId}' in parents and trashed=false`, fields: "nextPageToken,files(id,name,mimeType,size)", pageSize: "200", supportsAllDrives: "true", includeItemsFromAllDrives: "true", ...(pageToken ? { pageToken } : {}) });
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${q}`, { headers: { Authorization: `Bearer ${tk}` } });
    const j = await r.json();
    if (j.error) throw new Error(j.error.status === "PERMISSION_DENIED" || j.error.code === 403 || j.error.code === 404 ? "Sem permissão de leitura no Drive: reconecte o Google em Configurações → Integrações." : j.error.message);
    out.push(...(j.files || []));
    pageToken = j.nextPageToken || "";
  } while (pageToken);
  return out;
}

export async function baixarArquivo(id: string): Promise<Buffer> {
  const tk = await tokenAcesso();
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${tk}` } });
  if (!r.ok) throw new Error(`Não deu para baixar o arquivo do Drive (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}
