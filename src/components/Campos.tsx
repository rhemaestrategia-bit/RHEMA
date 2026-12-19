"use client";
import { useState } from "react";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Entende "01/2027", "1/27", "jan 2027", "janeiro de 2027" e devolve "2027-01". */
export function lerMes(txt: string): string | null {
  const t = txt.trim().toLowerCase();
  let m = t.match(/^(\d{1,2})\s*[\/\-. ]\s*(\d{2}|\d{4})$/);
  if (m) { const mm = +m[1], aa = +m[2] < 100 ? 2000 + +m[2] : +m[2]; return mm >= 1 && mm <= 12 ? `${aa}-${pad(mm)}` : null; }
  m = t.match(/^([a-zç]{3})[a-zç]*\.?\s*(?:de\s*)?[\/\-. ]?\s*(\d{2}|\d{4})$/);
  if (m) { const i = MESES.indexOf(m[1]); const aa = +m[2] < 100 ? 2000 + +m[2] : +m[2]; return i >= 0 ? `${aa}-${pad(i + 1)}` : null; }
  return null;
}
/** Entende "05/01/2027", "5/1/27" ou "5/1" (ano atual) e devolve "2027-01-05". */
export function lerData(txt: string): string | null {
  const m = txt.trim().match(/^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2}|\d{4}))?$/);
  if (!m) return null;
  const dd = +m[1], mm = +m[2], aa = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : new Date().getFullYear();
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return `${aa}-${pad(mm)}-${pad(dd)}`;
}
const mostraMes = (v: string) => (v ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : "");
const mostraData = (v: string) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : "");

/** Campo de mês escrito (mm/aaaa). Envia no formulário o valor "aaaa-mm" com o nome dado. */
export function CampoMes({ name, valor, largura = 110, rotulo }: { name: string; valor: string; largura?: number; rotulo?: string }) {
  const [txt, setTxt] = useState(mostraMes(valor));
  const v = lerMes(txt);
  return (
    <label className="campo-txt">
      {rotulo && <span>{rotulo}</span>}
      <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="mm/aaaa" inputMode="numeric" style={{ width: largura }} aria-invalid={!!txt && !v} />
      <input type="hidden" name={name} value={v || valor} />
    </label>
  );
}

/** Campo de data escrito (dd/mm/aaaa). Envia "aaaa-mm-dd" com o nome dado. */
export function CampoData({ name, valor, largura = 120, rotulo }: { name: string; valor: string; largura?: number; rotulo?: string }) {
  const [txt, setTxt] = useState(mostraData(valor));
  const v = lerData(txt);
  return (
    <label className="campo-txt">
      {rotulo && <span>{rotulo}</span>}
      <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="dd/mm/aaaa" inputMode="numeric" style={{ width: largura }} aria-invalid={!!txt && !v} />
      <input type="hidden" name={name} value={v || valor} />
    </label>
  );
}
