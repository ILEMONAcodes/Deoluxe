"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Mad rack v4 (feat/rack-drag-fix, local show-first).
 * Solomon live feedback 2026-12-29: hangers must sit ON the rod, garments
 * drag along the rod to reorder, tap pulls a garment front to see it
 * better, cutouts sharp + complete, "Rail it" mode removed, graphic
 * hoodies + statement caps join the collection.
 *
 * Asset contract (assets-v4/process.py): every rack cutout is a
 * 1200x1600 transparent canvas, hook top-centre at (600, 64), garment
 * complete with generous margin. The rod therefore passes through the
 * hook curve at 6.9% of image height for EVERY garment — alignment is
 * by construction, not by eye. No giant CSS scaling (v3 scaled side
 * images 7.2x, which cropped + softened them and threw hooks off-rod).
 * Hand-rolled springs (D-043): no animation library.
 */

type Concept = {
  id: string;
  name: string;
  note: string;
  src: string;
  side: string;
};

// [id, name, note, cutout stem, try-on stage colour, dark stage?]
const RAW: [string, string, string][] = [
  ["varsity", "Varsity Jacket — Maroon", "Wool body, gold snaps"],
  ["vest", "Sleeveless Vest — Black", "Chest monogram"],
  ["graphic-maroon", "Graphic Hoodie — Maroon", "DEOLUXE print"],
  ["hoodie", "Zip Hoodie — Cream", "Gold zip"],
  ["blazer", "Blazer — Maroon", "Tailored cut, gold buttons"],
  ["graphic-black", "Graphic Hoodie — Black", "DEOLUXE print"],
  ["knit-vest", "Hooded Knit Vest — Forest", "Hood, gold zip"],
  ["graphic-white", "Graphic Hoodie — White", "DEOLUXE print"],
  ["track", "Track Jacket — Black / Cream", "Colour-block sleeves"],
  ["graphic-forest", "Graphic Hoodie — Forest", "DEOLUXE print"],
  ["graphic-cream", "Graphic Hoodie — Cream", "DEOLUXE print"],
];
const CONCEPTS: Concept[] = RAW.map(([id, name, note]) => { const stem = id === "knit-vest" ? "knitvest" : id; return {
  id, name, note,
  src: `/images/concepts/deoluxe-rack-${stem}-front.webp`,
  side: `/images/concepts/deoluxe-rack-${stem}-side.webp`,
}; });
const BY_ID={get:(id:string)=>CONCEPTS.find(c=>c.id===id)};

const LOOKS = [
  { ...CONCEPTS[5], stage: "#f3f0eb", dark: false },
  { ...CONCEPTS[0], stage: "#f6efec", dark: false },
  { ...CONCEPTS[2], stage: "#650a09", dark: true },
  { ...CONCEPTS[8], stage: "#f1ede7", dark: false },
];

/* Collection: tops + graphic hoodies + caps + trousers. */
type Piece = { id: string; name: string; note: string; src: string };
const EXTRA: [string, string, string][] = [
  ["statement-cap-black", "Statement Trucker — Black", "Puff-letter front"],
  ["cap-maroon", "Snapback — Maroon", "Flat brim"],
  ["trouser-maroon-cargo", "Cargo Trousers — Maroon", "Baggy fit, flap pockets"],
  ["statement-cap-maroon", "Statement Trucker — Maroon", "Puff-letter front"],
  ["cap-black", "Dad Cap — Black Corduroy", "Curved brim"],
  ["trouser-black-baggy", "Baggy Sweatpants — Black", "Drawstring waist"],
  ["statement-cap-navy", "Statement Trucker — Navy", "Puff-letter front"],
  ["cap-cream", "Trucker — Cream", "Mesh back"],
  ["trouser-cream-wide", "Wide-Leg Trousers — Cream", "Pleated tailored cut"],
  ["statement-cap-forest", "Statement Trucker — Forest", "Puff-letter front"],
  ["cap-forest", "Snapback — Forest", "Flat brim"],
  ["trouser-forest-track", "Velvet Track Pants — Forest", "Gold side stripe"],
  ["statement-cap-cream", "Statement Trucker — Cream", "Maroon puff letters"],
];
const EXTRA_PIECES: Piece[] = EXTRA.map(([id, name, note]) => ({
  id, name, note,
  src: `/images/concepts/deoluxe-pile-${id}.webp`,
}));
const TOPS: Piece[] = CONCEPTS;
const COLLECTION: Piece[] = [...TOPS.flatMap((t, i) => [t, EXTRA_PIECES[i]]), ...EXTRA_PIECES.slice(TOPS.length)];

const PILE = COLLECTION.map((_, i) => ({
  left: `${(i % 3) * 31 + (Math.floor(i / 3) % 2 ? 3 : 0)}%`,
  top: `${Math.floor(i / 3) * 11.5}%`,
  rotate: ((i * 53) % 15) - 7,
  z: 2 + ((i * 29) % 6),
}));

function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}


function DetailSheet({ piece, onClose }: { piece: Piece; onClose: () => void }) {
  return (
    <div className="mad-db mad-fade-in" onClick={onClose}>
      <div
        className="mad-detail mad-detail-in"
        role="dialog"
        aria-modal="true"
        aria-label={`${piece.name}, concept detail`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mad-di">
          <Image src={piece.src} alt={piece.name} fill sizes="92vw" className="object-contain" />
        </div>
        <div className="mad-dc">
          <h3>{piece.name} <span className="mad-tag">Concept</span></h3>
          <p>{piece.note}. Concept only.</p>
          <div className="mad-da">
            <Link prefetch={false} href="/shop" className="mad-view">Shop →</Link>
            <button type="button" className="mad-close" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Hero rack — hooks on the rod, drag to reorder, tap to pull front */
/* ------------------------------------------------------------------ */

type Phys = { x: number; v: number; angle: number; av: number };

function HeroRack() {
  const [order, setOrder] = useState<string[]>(CONCEPTS.map((c) => c.id));
  const [activeId, setActiveId] = useState<string>("graphic-black");
  const [detail, setDetail] = useState<Piece | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const reduce = useReducedMotion();

  const wrapRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());
  const phys = useRef(new Map<string, Phys>());
  const orderRef = useRef(order);
  const activeRef = useRef(activeId);
  useEffect(() => { activeRef.current = activeId; }, [activeId]);
  useEffect(() => { orderRef.current = order; }, [order]);
  const drag = useRef<{
    id: string; startX: number; startY: number; baseX: number;
    lastX: number; lastT: number; vel: number; moved: boolean; pointerId: number;
  } | null>(null);

  const slotX = (index: number, width: number) => {
    const n = orderRef.current.length;
    const pad = Math.min(64, width * 0.09);
    return pad + (index * (width - pad * 2)) / (n - 1);
  };

  /* Spring loop: every garment eases to its slot; pendulum angle from
     horizontal velocity, pivoting at the hook. Direct DOM writes. */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const wrap = wrapRef.current;
      if (wrap) {
        const width = wrap.clientWidth;
        orderRef.current.forEach((id, i) => {
          let p = phys.current.get(id);
          if (!p) { p = { x: slotX(i, width), v: 0, angle: 0, av: 0 }; phys.current.set(id, p); }
          const isDrag = drag.current?.id === id && drag.current.moved;
          if (!isDrag) {
            let target = slotX(i, width);
            // Pulled-front garment must be fully visible even at rod ends:
            // slide its hook inward so the front view never clips.
            if (id === activeRef.current) {
              const half = Math.min(width * 0.46, 235);
              target = Math.max(half, Math.min(width - half, target));
            }
            const k = reduce ? 400 : 90;
            const c = reduce ? 60 : 13;
            p.v += ((target - p.x) * k - p.v * c) * dt;
            p.x += p.v * dt;
            if (Math.abs(target - p.x) < 0.05 && Math.abs(p.v) < 0.5) { p.x = target; p.v = 0; }
          }
          // Pendulum: driven by horizontal acceleration proxy (velocity),
          // gravity restoring, light damping. Reduced motion: no sway.
          if (!reduce) {
            const drive = isDrag ? -drag.current!.vel * 0.00035 : -p.v * 0.0016;
            p.av += (-26 * Math.sin(p.angle) - 1.6 * p.av + drive * 60) * dt;
            p.angle += p.av * dt;
            p.angle = Math.max(-0.16, Math.min(0.16, p.angle));
          } else { p.angle = 0; p.av = 0; }
          const node = nodeRefs.current.get(id);
          if (node) {
            const lift = isDrag ? -10 : 0;
            node.style.transform =
              `translate3d(${p.x}px, ${lift}px, 0) translateX(-50%) rotate(${(p.angle * 57.3).toFixed(2)}deg)`;
          }
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  const indexFromX = (x: number, width: number) => {
    const n = orderRef.current.length;
    const pad = Math.min(64, width * 0.09);
    const t = (x - pad) / Math.max(1, width - pad * 2);
    return Math.max(0, Math.min(n - 1, Math.round(t * (n - 1))));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const id = orderRef.current[indexFromX(e.clientX - rect.left, rect.width)];
    const p = phys.current.get(id);
    drag.current = {
      id, startX: e.clientX, startY: e.clientY,
      baseX: p ? p.x : slotX(orderRef.current.indexOf(id), wrap.clientWidth),
      lastX: e.clientX, lastT: performance.now(), vel: 0,
      moved: false, pointerId: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const id = d?.id;
    const wrap = wrapRef.current;
    if (!d || d.id !== id || !wrap) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.abs(dx) < 7) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.4) { drag.current = null; return; } // vertical = page scroll
      d.moved = true;
      setDragId(id);
      setActiveId(id);
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vel = 0.7 * d.vel + 0.3 * ((e.clientX - d.lastX) / dt) * 1000;
    d.lastX = e.clientX; d.lastT = now;
    const width = wrap.clientWidth;
    const x = Math.max(18, Math.min(width - 18, d.baseX + dx));
    const p = phys.current.get(id);
    if (p) { p.x = x; p.v = d.vel; }
    // Live reorder: neighbours slide aside as the dragged garment passes.
    const from = orderRef.current.indexOf(id);
    const to = indexFromX(x, width);
    if (to !== from) {
      const next = [...orderRef.current];
      next.splice(from, 1);
      next.splice(to, 0, id);
      orderRef.current = next;
      setOrder(next);
    }
  };

  const endDrag = (cancelled: boolean) => {
    const d = drag.current;
    if (!d) return;
    const id = d.id;
    drag.current = null;
    setDragId(null);
    if (!d.moved && !cancelled) {
      // Tap: first tap pulls it front-facing; tap again opens detail.
      if (activeId === id) {
        const c = BY_ID.get(id)!;
        setDetail({ id: c.id, name: c.name, note: c.note, src: c.src });
      } else {
        setActiveId(id);
        const p = phys.current.get(id);
        if (p && !reduce) p.av += 0.55; // little swing as it pulls forward
      }
    } else if (d.moved) {
      const p = phys.current.get(id);
      if (p) { p.v = d.vel; if (!reduce) p.av += Math.max(-1.4, Math.min(1.4, -d.vel * 0.0011)); }
      setActiveId(id);
    }
  };

  const onKeyTap = (id: string) => () => {
    if (activeId === id) {
      const c = BY_ID.get(id)!;
      setDetail({ id: c.id, name: c.name, note: c.note, src: c.src });
    } else setActiveId(id);
  };

  const current = BY_ID.get(activeId) ?? CONCEPTS[0];

  return (
    <section className="mad-rack">
      <h2 id="mad-rack-title" className="mad-sr">The Deoluxe rack</h2>
      <div
        className="mad-rail-wrap"
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => endDrag(false)}
        onPointerCancel={() => endDrag(true)}
      >
        <div className="mad-rod" aria-hidden="true">
          <span className="mad-bracket mad-bracket--l" />
          <span className="mad-bracket mad-bracket--r" />
        </div>
        {order.map((id, i) => {
          const piece = BY_ID.get(id)!;
          const isActive = id === activeId;
          const isDrag = id === dragId;
          return (
            <button
              key={id}
              ref={(el) => { if (el) nodeRefs.current.set(id, el); else nodeRefs.current.delete(id); }}
              type="button"
              data-garment={id}
              data-order-index={i}
              aria-label={`${piece.name}, concept`}
              className={`mad-hb${isActive ? " is-active" : ""}${isDrag ? " is-dragging" : ""}`}
              style={{ zIndex: isDrag ? 30 : isActive ? 20 : 10 - Math.abs(i - order.indexOf(activeId)) }}
              onClick={onKeyTap(id)}
              onFocus={() => setActiveId(id)}
            >
              <span className="mad-hi">
                <Image src={piece.side} alt="" fill sizes="420px" className="mad-garment mad-gs" loading="eager" />
                <Image src={piece.src} alt="" fill sizes="640px" className="mad-garment mad-gf" loading="eager" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mad-caption">
        <p key={current.id} className="mad-cn mad-fs">
          Deoluxe {current.name} · Concept
        </p>
        <p className="mad-ch">Drag · tap to view</p>
      </div>
      {detail ? <DetailSheet piece={detail} onClose={() => setDetail(null)} /> : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Scroll try-on — pinned stage, ghost-next, snap per look          */
/* ------------------------------------------------------------------ */

function TryOn() {
  const outerRef = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const look = LOOKS[index];
  const next = LOOKS[index + 1];

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = outerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const total = el.offsetHeight - window.innerHeight;
        if (total <= 0) return;
        const progress = Math.min(1, Math.max(0, -rect.top / total));
        setIndex(Math.round(progress * (LOOKS.length - 1)));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);


  return (
    <section className="mad-to" ref={outerRef}>
      <div className={`mad-stage${look.dark ? " is-dark" : ""}`} style={{ backgroundColor: look.stage }}>
        <div className="mad-sp">
          <p className="eyebrow">Try-on</p>
          <h2 id="mad-tryon-title">Scroll to try on.</h2>
          <div key={look.id} className="mad-fs">
            <h3>{look.name} <span className="mad-tag">Concept</span></h3>
            <p>{look.note}.</p>
          </div>
          <div className="mad-sc">
            <span>{String(index + 1).padStart(2, "0")} / {String(LOOKS.length).padStart(2, "0")}</span>
          </div>
        </div>
        <div className="mad-sg">
          <div key={look.id} className="mad-li mad-ln">
            <Image src={look.src} alt={look.name} fill sizes="78vw" className="object-contain" loading="eager" />
          </div>
          {next ? (
            <div className="mad-ghost" aria-hidden="true">
              <Image src={next.src} alt="" fill className="object-contain" />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Grid / Pile — same pieces FLIP between them (Rail removed, v4)   */
/* ------------------------------------------------------------------ */

type Mode = "grid" | "pile";

function Modes() {
  const [mode, setMode] = useState<Mode>("pile");
  const [selected, setSelected] = useState<Piece | null>(null);
  const reduce = useReducedMotion();
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const firstRects = useRef<DOMRect[] | null>(null);

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return;
    if (!reduce) {
      firstRects.current = cardRefs.current.map((el) => el?.getBoundingClientRect() ?? new DOMRect());
    }
    setMode(nextMode);
  };

  useLayoutEffect(() => {
    const first = firstRects.current;
    firstRects.current = null;
    if (!first || reduce) return;
    cardRefs.current.forEach((el, i) => {
      if (!el || !first[i]) return;
      const last = el.getBoundingClientRect();
      const dx = first[i].left - last.left;
      const dy = first[i].top - last.top;
      const sx = last.width ? first[i].width / last.width : 1;
      const sy = last.height ? first[i].height / last.height : 1;
      const rotate = mode === "pile" ? PILE[i].rotate : 0;
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
      requestAnimationFrame(() => {
        el.style.transition = `transform 750ms cubic-bezier(.22, 1.36, .36, 1) ${i * 28}ms`;
        el.style.transform = `rotate(${rotate}deg)`;
      });
    });
  }, [mode, reduce]);

  return (
    <section className="mad-modes">
      <div className="mad-mh">
        <div>
          <p className="eyebrow">{COLLECTION.length} pieces</p>
          <h2 id="mad-modes-title">Grid it. Pile it.</h2>
        </div>
        <div className="mad-toggle" aria-label="Layout">
          {(["grid","pile"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={mode === m ? "is-on" : ""}
              onClick={() => switchMode(m)}
            >
              {m === "grid" ? "Grid it" : "Pile it"}
            </button>
          ))}
        </div>
      </div>

      <div className={`mad-col mad-col--${mode}`}>
        {COLLECTION.map((piece, i) => (
          <button
            key={piece.id}
            ref={(el) => { cardRefs.current[i] = el; }}
            type="button"
            className="mad-card"
            style={
              mode === "pile"
                ? { left: PILE[i].left, top: PILE[i].top, zIndex: PILE[i].z, transform: `rotate(${reduce ? 0 : PILE[i].rotate}deg)` }
                : undefined
            }
            onClick={() => setSelected(piece)}
            aria-label={`${piece.name}, concept detail`}
          >
            <span className="mad-ci">
              <Image src={piece.src} alt="" fill sizes="46vw" className="object-contain" loading="eager" />
            </span>
            <span className="mad-cc">
              <strong>{piece.name}</strong>
              <span className="mad-tag">Concept</span>
            </span>
          </button>
        ))}
      </div>

      {selected ? <DetailSheet piece={selected} onClose={() => setSelected(null)} /> : null}
    </section>
  );
}

export default function MadRack() {
  return (
    <div className="mad">
      <HeroRack />
      <TryOn />
      <Modes />
    </div>
  );
}
