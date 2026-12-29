"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Mad rack prototype (feat/mad-rack-tryon).
 * Concept garments only — clothes on hangers, no bodies, no invented
 * price/stock. Images live in public/images/concepts/ (uploaded via
 * GitHub web; binaries cannot travel through the connector).
 * Hand-rolled springs/FLIP: Motion cost ~59KB gzip and broke the
 * 150KB home JS budget (see docs/DECISIONS.md D-043).
 */

type Concept = {
  id: string;
  name: string;
  note: string;
  src: string;
  alt: string;
  stage: string;
  dark?: boolean;
};

// [id, name, note, image file, try-on stage colour, dark stage?]
const RAW: [string, string, string, string, string, boolean?][] = [
  ["varsity", "Varsity Jacket — Maroon", "Wool body, gold snaps, chest monogram", "maroon-varsity-jacket-hanger", "#f4e3e2"],
  ["vest-cap", "Vest & Cap — Black / Maroon", "Sleeveless vest with matching snapback", "black-vest-maroon-cap-hanger", "#f2ede8"],
  ["hoodie", "Zip Hoodie — Cream", "Heavyweight fleece, gold zip, tonal chest logo", "cream-zip-hoodie-hanger", "#faf7f4"],
  ["blazer", "Blazer — Maroon", "Tailored overshirt cut, gold buttons", "maroon-blazer-hanger", "#650a09", true],
  ["knit-vest", "Hooded Knit Vest — Forest", "Sleeveless knit, drawstring hood, gold zip", "forest-hooded-knit-vest-hanger", "#e3ece5"],
  ["track-set", "Track Set — Black / Cream", "Colour-block jacket and matching pants", "black-cream-track-set-hangers", "#ece7e1"],
];
const CONCEPTS: Concept[] = RAW.map(([id, name, note, file, stage, dark]) => ({
  id, name, note, stage, dark,
  src: `/images/concepts/deoluxe-concept-${file}.webp`,
  alt: `${name} — Deoluxe concept garment on a hanger`,
}));

const LOOKS = [CONCEPTS[0], CONCEPTS[2], CONCEPTS[3], CONCEPTS[5]];

/* Seeded pile transforms — same "mess" every visit, Elo-style. */
const PILE = [
  { left: "2%", top: "4%", rotate: -7, z: 3 },
  { left: "52%", top: "0%", rotate: 6, z: 2 },
  { left: "26%", top: "30%", rotate: 3, z: 5 },
  { left: "58%", top: "38%", rotate: -5, z: 4 },
  { left: "4%", top: "56%", rotate: 8, z: 2 },
  { left: "46%", top: "64%", rotate: -3, z: 6 },
];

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

function ConceptTag() {
  return <span className="mad-tag">Concept</span>;
}

/* ------------------------------------------------------------------ */
/* 1. Hero rack — side-profile slots, pull one forward, pendulum sway  */
/* ------------------------------------------------------------------ */

function HeroRack() {
  const [active, setActive] = useState(0);
  const [pulls, setPulls] = useState(0);
  const router = useRouter();
  const current = CONCEPTS[active];

  const pull = (i: number) => {
    if (i !== active) {
      setActive(i);
      setPulls((p) => p + 1);
    }
  };

  return (
    <section className="mad-rack" aria-labelledby="mad-rack-title">
      <div className="mad-rack-head">
        <p className="eyebrow">The rack · concepts</p>
        <h2 id="mad-rack-title">Pull one off the rail.</h2>
        <p className="mad-sub">Hover, tap or tab through the hangers. Tap the pulled piece again to shop.</p>
      </div>

      <div className="mad-rail-wrap">
        <div className="mad-rail" aria-hidden="true" />
        <div className="mad-slots" role="listbox" aria-label="Concept garments on a rail">
          {CONCEPTS.map((piece, i) => {
            const isActive = i === active;
            const distance = Math.abs(i - active);
            return (
              <button
                key={piece.id}
                type="button"
                role="option"
                aria-selected={isActive}
                aria-label={`${piece.name}, concept${isActive ? ", pulled forward. Activate again to shop" : ""}`}
                className={`mad-slot${isActive ? " is-active" : ""}`}
                style={{ flexGrow: isActive ? 5.2 : 1 }}
                onMouseEnter={() => pull(i)}
                onFocus={() => pull(i)}
                onClick={() => (isActive ? router.push("/shop") : pull(i))}
              >
                <span
                  key={`${piece.id}-${pulls}`}
                  className={`mad-hanger${pulls > 0 && distance <= 2 ? ` mad-swing-${distance}` : ""}`}
                  style={{ animationDelay: `${distance * 90}ms` }}
                >
                  <span className="mad-hook" aria-hidden="true" />
                  <span className="mad-slot-img">
                    <Image
                      src={piece.src}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 420px, 62vw"
                      className="object-cover"
                      priority={i === 0}
                    />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mad-caption" aria-live="polite">
        <div key={current.id} className="mad-caption-inner mad-fade-slide">
          <div>
            <h3>{current.name} <ConceptTag /></h3>
            <p>{current.note}. No price yet — tell us if it should exist.</p>
          </div>
          <Link prefetch={false} href="/shop" className="mad-view">
            View in shop →
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Scroll try-on — pinned stage, ghost-next, snap per look          */
/* ------------------------------------------------------------------ */

function TryOn() {
  const outerRef = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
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
        // Snap: nearest look wins, never a half-dressed state.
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

  const goTo = (i: number) => {
    const el = outerRef.current;
    if (!el) return;
    const total = el.offsetHeight - window.innerHeight;
    const top = el.offsetTop + (total * i) / (LOOKS.length - 1);
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section aria-labelledby="mad-tryon-title" className="mad-tryon-outer" ref={outerRef}>
      <div
        className={`mad-stage${look.dark ? " is-dark" : ""}`}
        style={{ backgroundColor: look.stage }}
      >
        <div className="mad-stage-copy">
          <p className="eyebrow">Try-on · {LOOKS.length} looks</p>
          <h2 id="mad-tryon-title">Scroll to dress the rail.</h2>
          <div key={look.id} className="mad-fade-slide">
            <h3>{look.name} <ConceptTag /></h3>
            <p>{look.note}.</p>
          </div>
          <div className="mad-stage-controls">
            <button type="button" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} aria-label="Previous look">←</button>
            <span aria-live="polite">{String(index + 1).padStart(2, "0")} / {String(LOOKS.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => goTo(Math.min(LOOKS.length - 1, index + 1))} disabled={index === LOOKS.length - 1} aria-label="Next look">→</button>
          </div>
          <div className="mad-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${(index + 1) / LOOKS.length})` }} />
          </div>
        </div>

        <div className="mad-stage-garment">
          <div key={look.id} className="mad-look-img mad-look-in">
            <Image src={look.src} alt={look.alt} fill sizes="(min-width: 1024px) 460px, 78vw" className="object-cover" />
          </div>
          {next ? (
            <div className="mad-ghost" aria-hidden="true">
              <Image src={next.src} alt="" fill sizes="240px" className="object-cover" />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Elo modes — Rail / Grid / Pile, same garments FLIP between them  */
/* ------------------------------------------------------------------ */

type Mode = "rail" | "grid" | "pile";
const MODES: { id: Mode; label: string }[] = [
  { id: "rail", label: "Rail" },
  { id: "grid", label: "Grid" },
  { id: "pile", label: "Pile" },
];

function Modes() {
  const [mode, setMode] = useState<Mode>("pile");
  const [selected, setSelected] = useState<Concept | null>(null);
  const reduce = useReducedMotion();
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const firstRects = useRef<DOMRect[] | null>(null);

  const switchMode = (nextMode: Mode) => {
    if (nextMode === mode) return;
    if (!reduce) {
      // FLIP "First": where every card is now.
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
      // Invert, then play to identity with a spring-like overshoot curve.
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
      requestAnimationFrame(() => {
        el.style.transition = `transform 750ms cubic-bezier(.22, 1.36, .36, 1) ${i * 35}ms`;
        el.style.transform = `rotate(${rotate}deg)`;
      });
    });
  }, [mode, reduce]);

  return (
    <section className="mad-modes" aria-labelledby="mad-modes-title">
      <div className="mad-modes-head">
        <div>
          <p className="eyebrow">One collection, three moods</p>
          <h2 id="mad-modes-title">Rail it. Grid it. Pile it.</h2>
        </div>
        <div className="mad-toggle" role="tablist" aria-label="Collection layout">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={mode === m.id ? "is-on" : ""}
              onClick={() => switchMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`mad-collection mad-collection--${mode}`}>
        {CONCEPTS.map((piece, i) => (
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
            aria-label={`${piece.name}, concept. Open detail`}
          >
            <span className="mad-card-img">
              <Image src={piece.src} alt="" fill sizes="(min-width: 1024px) 360px, 46vw" className="object-cover" />
            </span>
            {mode !== "rail" ? (
              <span className="mad-card-copy">
                <strong>{piece.name}</strong>
                <ConceptTag />
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="mad-detail-backdrop mad-fade-in" onClick={() => setSelected(null)}>
          <div
            className="mad-detail mad-detail-in"
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.name}, concept detail`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mad-detail-img">
              <Image src={selected.src} alt={selected.alt} fill sizes="(min-width: 768px) 520px, 92vw" className="object-cover" />
            </div>
            <div className="mad-detail-copy">
              <h3>{selected.name} <ConceptTag /></h3>
              <p>{selected.note}. Concept only — no price or stock until Deoluxe confirms it.</p>
              <div className="mad-detail-actions">
                <Link prefetch={false} href="/shop" className="mad-view">View in shop →</Link>
                <button type="button" className="mad-close" onClick={() => setSelected(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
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
