"use client";
import { useState } from "react";
import { iaTestar } from "@/app/painel/actions-ia";

export default function TestarIA({ provedor }: { provedor: string }) {
  const [st, setSt] = useState<string>("");
  return (
    <span className="row" style={{ gap: 8 }}>
      <button type="button" className="btn sec sm" onClick={async () => { setSt("testando..."); const r: any = await iaTestar(provedor); setSt(r.ok ? `✓ respondeu: ${r.texto}` : `✗ ${r.erro}`); }}>Testar</button>
      {st && <span className="apagado" style={{ fontSize: 12.5 }}>{st}</span>}
    </span>
  );
}
