"use client";
/** Marca ou desmarca todas as caixas "ids" do formulário. */
export default function MarcarTodas() {
  return (
    <button type="button" className="btn sec sm" onClick={(e) => {
      const f = (e.currentTarget as HTMLButtonElement).form; if (!f) return;
      const cx = [...f.querySelectorAll<HTMLInputElement>('input[name="ids"]')];
      const todas = cx.every((c) => c.checked); cx.forEach((c) => (c.checked = !todas));
    }}>Marcar / desmarcar todas</button>
  );
}
