import "server-only";
import { db } from "./db";
import { horariosOcupados } from "./google";

export type Tipo = {
  id: string; nome: string; slug: string; tipo: string; duracao_min: number; online: boolean; dias: number[];
  hora_ini: string; hora_fim: string; intervalo_min: number; limite_dia: number | null; antecedencia_horas: number;
  para_leads: boolean; descricao: string | null; ativo: boolean;
};

const TZ = "-03:00"; // Brasil sem horário de verão
const diaISO = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
const min = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export type Horario = { dia: string; hora: string; inicio: string; fim: string };

// Horários livres dos próximos N dias, já tirando o que está ocupado no Google Agenda e na plataforma.
export async function horariosLivres(tipo: Tipo, diasAFrente = 21): Promise<Horario[]> {
  const agora = Date.now();
  const hoje = diaISO(new Date());
  const ateDia = diaISO(new Date(agora + diasAFrente * 864e5));
  const inicioJanela = `${hoje}T00:00:00${TZ}`;
  const fimJanela = `${ateDia}T23:59:59${TZ}`;

  const [ocupGoogle, { data: comps }] = await Promise.all([
    horariosOcupados(new Date(inicioJanela).toISOString(), new Date(fimJanela).toISOString()),
    db().from("compromissos").select("inicio,fim,tipo_agendamento_id").gte("inicio", new Date(inicioJanela).toISOString()).lte("inicio", new Date(fimJanela).toISOString()),
  ]);
  const ocupados = [
    ...(ocupGoogle || []).map((b) => [new Date(b.start).getTime(), new Date(b.end).getTime()]),
    ...(comps || []).map((c) => [new Date(c.inicio).getTime(), c.fim ? new Date(c.fim).getTime() : new Date(c.inicio).getTime() + 60 * 60000]),
  ];
  const porDia = new Map<string, number>();
  (comps || []).filter((c) => c.tipo_agendamento_id === tipo.id).forEach((c) => {
    const d = diaISO(new Date(c.inicio));
    porDia.set(d, (porDia.get(d) || 0) + 1);
  });

  const livres: Horario[] = [];
  const passo = tipo.duracao_min + (tipo.intervalo_min || 0);
  const folga = (tipo.intervalo_min || 0) * 60000;
  for (let i = 0; i <= diasAFrente; i++) {
    const dia = diaISO(new Date(agora + i * 864e5));
    const ds = new Date(`${dia}T12:00:00${TZ}`).getUTCDay();
    if (!tipo.dias.includes(ds)) continue;
    let restantes = tipo.limite_dia ? tipo.limite_dia - (porDia.get(dia) || 0) : Infinity;
    for (let m = min(tipo.hora_ini); m + tipo.duracao_min <= min(tipo.hora_fim) && restantes > 0; m += passo) {
      const ini = new Date(`${dia}T${hhmm(m)}:00${TZ}`).getTime();
      const fim = ini + tipo.duracao_min * 60000;
      if (ini < agora + tipo.antecedencia_horas * 3600000) continue;
      if (ocupados.some(([a, b]) => ini - folga < b && fim + folga > a)) continue;
      livres.push({ dia, hora: hhmm(m), inicio: new Date(ini).toISOString(), fim: new Date(fim).toISOString() });
    }
  }
  return livres;
}
