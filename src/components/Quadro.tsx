"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { moverEtapa } from "@/app/painel/actions";

export type Card = { id: string; titulo: string; etapa: string; cliente: string; clienteCor: string; clienteLogo?: string | null; clienteIni: string; data?: string | null; prazo?: string | null; atrasada?: boolean; editor?: string | null; extra?: boolean; formato?: string | null };
type Etapa = { id: string; nome: string; cor: string };

export default function Quadro({ cards, etapas }: { cards: Card[]; etapas: readonly Etapa[] }) {
  const [lista, setLista] = useState(cards);
  const [sobre, setSobre] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const quadroRef = useRef<HTMLDivElement>(null);
  const st = useRef<{ id: string; x: number; y: number; dx: number; dy: number; ativo: boolean; tipo: string; timer?: any; fantasma?: HTMLElement; alvo?: string | null; arrastou?: boolean } | null>(null);

  useEffect(() => setLista(cards), [cards]);

  useEffect(() => {
    const bloqueiaToque = (e: TouchEvent) => { if (st.current?.ativo) e.preventDefault(); };
    window.addEventListener("touchmove", bloqueiaToque, { passive: false });
    return () => window.removeEventListener("touchmove", bloqueiaToque);
  }, []);

  function ativar(el: HTMLElement) {
    const s = st.current!;
    s.ativo = true;
    const r = el.getBoundingClientRect();
    s.dx = s.x - r.left; s.dy = s.y - r.top;
    const f = el.cloneNode(true) as HTMLElement;
    f.classList.add("fantasma");
    f.style.width = `${r.width}px`; f.style.left = `${r.left}px`; f.style.top = `${r.top}px`;
    document.body.appendChild(f);
    s.fantasma = f;
    document.body.classList.add("arrastando");
    setArrastando(s.id);
    if (navigator.vibrate) navigator.vibrate(12);
  }

  function mover(x: number, y: number) {
    const s = st.current!;
    if (s.fantasma) { s.fantasma.style.left = `${x - s.dx}px`; s.fantasma.style.top = `${y - s.dy}px`; }
    const el = document.elementFromPoint(x, y)?.closest("[data-etapa]") as HTMLElement | null;
    const alvo = el?.dataset.etapa || null;
    if (alvo !== s.alvo) { s.alvo = alvo; setSobre(alvo); }
    const q = quadroRef.current;
    if (q) {
      const r = q.getBoundingClientRect();
      if (x > r.right - 60) q.scrollLeft += 14;
      else if (x < r.left + 60) q.scrollLeft -= 14;
    }
  }

  function terminar(cancelou = false) {
    const s = st.current;
    if (!s) return;
    clearTimeout(s.timer);
    s.fantasma?.remove();
    document.body.classList.remove("arrastando");
    if (s.ativo) s.arrastou = true;
    if (s.ativo && !cancelou && s.alvo) {
      const card = lista.find((c) => c.id === s.id);
      if (card && card.etapa !== s.alvo) {
        const destino = s.alvo;
        setLista((l) => l.map((c) => (c.id === s.id ? { ...c, etapa: destino } : c)));
        start(async () => { await moverEtapa(s.id, destino); router.refresh(); });
      }
    }
    setSobre(null); setArrastando(null);
    s.ativo = false;
    setTimeout(() => { if (st.current === s) st.current = null; }, 0);
  }

  function down(e: React.PointerEvent<HTMLAnchorElement>, id: string) {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    st.current = { id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, ativo: false, tipo: e.pointerType };
    if (e.pointerType !== "mouse") st.current.timer = setTimeout(() => st.current && !st.current.ativo && ativar(el), 220);
    const mv = (ev: PointerEvent) => {
      const s = st.current; if (!s) return;
      const dist = Math.hypot(ev.clientX - s.x, ev.clientY - s.y);
      if (!s.ativo) {
        if (s.tipo === "mouse" && dist > 6) { ativar(el); }
        else if (s.tipo !== "mouse" && dist > 10) { clearTimeout(s.timer); limpa(); return; }
        else return;
      }
      mover(ev.clientX, ev.clientY);
    };
    const up = () => { limpa(); terminar(); };
    const cancel = () => { limpa(); terminar(true); };
    const limpa = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

  return (
    <div className="quadro" ref={quadroRef}>
      {etapas.map((et) => {
        const doEt = lista.filter((c) => c.etapa === et.id);
        return (
          <section key={et.id} data-etapa={et.id} className={`coluna ${sobre === et.id ? "sobre" : ""}`} style={{ ["--e" as any]: et.cor }} aria-label={et.nome}>
            <header><span className="dot" style={{ background: et.cor }} />{et.nome}<span className="n">{doEt.length}</span></header>
            {doEt.map((c) => (
              <a
                key={c.id}
                href={`/painel/tarefas/${c.id}`}
                className={`pc ${c.atrasada ? "late" : ""} ${arrastando === c.id ? "origem" : ""}`}
                style={{ ["--c" as any]: c.clienteCor }}
                draggable={false}
                onPointerDown={(e) => down(e, c.id)}
                onClick={(e) => { if (st.current?.arrastou) { e.preventDefault(); st.current = null; } }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <span className="cli">
                  {c.clienteLogo ? <img className="avatar" src={c.clienteLogo} alt="" style={{ width: 20, height: 20, ["--c" as any]: c.clienteCor }} /> : <span className="avatar ini" style={{ width: 20, height: 20, fontSize: 9, ["--c" as any]: c.clienteCor }}>{c.clienteIni}</span>}
                  <span className="apagado" style={{ fontWeight: 600 }}>{c.cliente}</span>
                </span>
                <span className="t">{c.titulo}</span>
                <span className="pe">
                  {c.formato && <span className="tag">{c.formato}</span>}
                  {c.data && <span className="tag">{dm(c.data)}</span>}
                  {c.atrasada && <span className="tag erro">Atrasada</span>}
                  {c.extra && <span className="tag warn">Extra</span>}
                  {c.editor && <span className="ed" title={c.editor}>{c.editor.slice(0, 2).toUpperCase()}</span>}
                </span>
              </a>
            ))}
            {!doEt.length && <div className="solta">Solte aqui</div>}
          </section>
        );
      })}
    </div>
  );
}
