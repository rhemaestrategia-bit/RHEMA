/** Monta o "Pix copia e cola" (BR Code) com valor, o mesmo que os bancos leem no QR Code. */
export type TipoChavePix = "celular" | "cpf" | "cnpj" | "email" | "aleatoria";

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

function semAcento(t: string) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().trim();
}

function crc16(texto: string) {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizarChave(chave: string, tipo: TipoChavePix) {
  const c = chave.trim();
  if (tipo === "celular") {
    const d = c.replace(/\D/g, "");
    return d.startsWith("55") && d.length >= 12 ? `+${d}` : `+55${d}`;
  }
  if (tipo === "cpf" || tipo === "cnpj") return c.replace(/\D/g, "");
  if (tipo === "email") return c.toLowerCase();
  return c;
}

export function pixCopiaECola(o: { chave: string; tipo: TipoChavePix; nome: string; cidade: string; valor: number; identificador?: string }) {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", normalizarChave(o.chave, o.tipo));
  const txid = (o.identificador ?? "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const corpo =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    (o.valor > 0 ? campo("54", o.valor.toFixed(2)) : "") +
    campo("58", "BR") +
    campo("59", semAcento(o.nome).slice(0, 25) || "RHEMA") +
    campo("60", semAcento(o.cidade).slice(0, 15) || "SAO PAULO") +
    campo("62", campo("05", txid)) +
    "6304";
  return corpo + crc16(corpo);
}
