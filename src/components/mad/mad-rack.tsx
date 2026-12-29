"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, LazyMotion, domMax, m as motion, useReducedMotion } from "motion/react";

/**
 * Mad rack prototype (feat/mad-rack-tryon).
 * Concept garments only — clothes on hangers, no bodies, no invented
 * price/stock. Images live in public/images/concepts/ (uploaded via
 * GitHub web; binaries cannot travel through the connector).
 */

type Concept = {
  id: string;
  name: string;
  note: string;
  src: string;
  alt: string;
  stage: string; // try-on background
  dark?: boolean;
};

const CONCEPTS: Concept[] = [
  {
    id: "varsity",
    name: "Varsity Jacket — Maroon",
    note: "Wool body, gold snaps, chest monogram",
    src: "/images/concepts/deoluxe-concept-maroon-varsity-jacket-hanger.webp",
    alt: "Maroon Deoluxe varsity jacket with embroidered chest logo hanging on a gold hanger",
    stage: "#f4e3e2",
  },
  {
    id: "vest-cap",
    name: "Vest & Cap — Black / Maroon",
    note: "Sleeveless vest with matching snapback",
    src: "/images/concepts/deoluxe-concept-black-vest-maroon-cap-hanger.webp",
    alt: "Black Deoluxe sleeveless vest on a hanger beside a maroon Deoluxe cap",
    stage: "#f2ede8",
  },
  {
    id: "hoodie",
    name: "Zip Hoodie — Cream",
    note: "Heavyweight fleece, gold zip, tonal chest logo",
    src: "/images/concepts/deoluxe-concept-cream-zip-hoodie-hanger.webp",
    alt: "Cream Deoluxe zip-up hoodie with maroon chest logo hanging on a rail",
    stage: "#faf7f4",
  },
  {
    id: "blazer",
    name: "Blazer — Maroon",
    note: "Tailored overshirt cut, gold buttons",
    src: "/images/concepts/deoluxe-concept-maroon-blazer-hanger.webp",
    alt: "Deep maroon Deoluxe tailored blazer with gold buttons hanging on a gold hanger",
    stage: "#650a09",
    dark: true,
  },
  {
    id: "knit-vest",
    name: "Hooded Knit Vest — Forest",
    note: "Sleeveless knit, drawstring hood, gold zip",
    src: "/images/concepts/deoluxe-concept-forest-hooded-knit-vest-hanger.webp",
    alt: "Forest-green Deoluxe sleeveless hooded knit vest hanging on a wooden hanger",
    stage: "#e3ece5",
  },
  {
    id: "track-set",
    name: "Track Set — Black / Cream",
    note: "Colour-block jacket and matching pants",
    src: "/images/concepts/deoluxe-concept-black-cream-track-set-hangers.webp",
    alt: "Black and cream Deoluxe track jacket and matching pants hanging side by side",
    stage: "#ece7e1",
  },
];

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

const SPRING = { type: "spring", stiffness: 260, damping: 26, mass: 0.9 } as const;
const SOFT = { type: "spring", stiffness: 170, damping: 22, mass: 1 } as const;

function ConceptTag() {
  return <span className="mad-tag">Concept</span>;
}

/* ------------------------------------------------------------------ */
/* 1. Hero rack — side-profile slots, pull one forward, pendulum sway  */
/* ------------------------------------------------------------------ */

function HeroRack() {
  const [active, setActive] = useState(0);
  const [pulls, setPulls] = useState(0);
  const reduce = useReducedMotion();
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
            // Pendulum: pulled garment swings most, neighbours answer weaker + later.
            const swing = reduce || pulls === 0
              ? 0
              : isActive
                ? [0, 2.4, -1.5, 0.7, 0]
                : distance === 1
                  ? [0, 1.1, -0.7, 0.3, 0]
                  : distance === 2
                    ? [0, 0.5, -0.3, 0]
                    : 0;
            return (
              <motion.button
                key={piece.id}
                type="button"
                role="option"
                aria-selected={isActive}
                aria-label={`${piece.name}, concept${isActive ? ", pulled forward. Activate again to shop" : ""}`}
                className={`mad-slot${isActive ? " is-active" : ""}`}
                animate={{ flexGrow: isActive ? 5.2 : 1 }}
                transition={reduce ? { duration: 0 } : SPRING}
                onMouseEnter={() => pull(i)}
                onFocus={() => pull(i)}
                onClick={() => (isActive ? router.push("/shop") : pull(i))}
              >
                <motion.span
                  key={`${piece.id}-${pulls}`}
                  className="mad-hanger"
                  animate={{ rotate: swing }}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { duration: 1.15, delay: distance * 0.09, ease: [0.22, 1, 0.36, 1] }
                  }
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
                </motion.span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="mad-caption" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mad-caption-inner"
          >
            <div>
              <h3>{current.name} <ConceptTag /></h3>
              <p>{current.note}. No price yet — tell us if it should exist.</p>
            </div>
            <Link prefetch={false} href="/shop" className="mad-view">
              View in shop →
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Scroll try-on — pinned stage, ghost-next, snap per look          */
/* ------------------------------------------------------------------ */

function TryOn() {
  const outerRef = useRef<HTMLDivElement>(null);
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
      <motion.div
        className={`mad-stage${look.dark ? " is-dark" : ""}`}
        animate={{ backgroundColor: look.stage }}
        transition={{ duration: reduce ? 0 : 0.7 }}
      >
        <div className="mad-stage-copy">
          <p className="eyebrow">Try-on · {LOOKS.length} looks</p>
          <h2 id="mad-tryon-title">Scroll to dress the rail.</h2>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={look.id}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <h3>{look.name} <ConceptTag /></h3>
              <p>{look.note}.</p>
            </motion.div>
          </AnimatePresence>
          <div className="mad-stage-controls">
            <button type="button" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} aria-label="Previous look">←</button>
            <span aria-live="polite">{String(index + 1).padStart(2, "0")} / {String(LOOKS.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => goTo(Math.min(LOOKS.length - 1, index + 1))} disabled={index === LOOKS.length - 1} aria-label="Next look">→</button>
          </div>
          <div className="mad-progress" aria-hidden="true">
            <motion.span animate={{ scaleX: (index + 1) / LOOKS.length }} transition={reduce ? { duration: 0 } : SOFT} />
          </div>
        </div>

        <div className="mad-stage-garment">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={look.id}
              className="mad-look-img"
              initial={reduce ? false : { x: 140, opacity: 0, rotate: 2.5 }}
              animate={{ x: 0, opacity: 1, rotate: 0 }}
              exit={reduce ? undefined : { x: -90, opacity: 0, rotate: -2 }}
              transition={reduce ? { duration: 0 } : SOFT}
            >
              <Image src={look.src} alt={look.alt} fill sizes="(min-width: 1024px) 460px, 78vw" className="object-cover" />
            </motion.div>
          </AnimatePresence>
          {next ? (
            <div className="mad-ghost" aria-hidden="true">
              <Image src={next.src} alt="" fill sizes="240px" className="object-cover" />
            </div>
          ) : null}
        </div>
      </motion.div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Elo modes — Rail / Grid / Pile, same garments morph              */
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
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <LayoutGroup>
        <div className={`mad-collection mad-collection--${mode}`}>
          {CONCEPTS.map((piece, i) => (
            <motion.button
              key={piece.id}
              type="button"
              layout={!reduce}
              layoutId={reduce ? undefined : `mad-card-${piece.id}`}
              className="mad-card"
              style={mode === "pile" ? { left: PILE[i].left, top: PILE[i].top, zIndex: PILE[i].z } : undefined}
              animate={{ rotate: mode === "pile" && !reduce ? PILE[i].rotate : 0 }}
              transition={reduce ? { duration: 0 } : { ...SOFT, delay: i * 0.035 }}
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
            </motion.button>
          ))}
        </div>

        <AnimatePresence>
          {selected ? (
            <motion.div
              className="mad-detail-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
            >
              <motion.div
                layoutId={reduce ? undefined : `mad-card-${selected.id}`}
                className="mad-detail"
                role="dialog"
                aria-modal="true"
                aria-label={`${selected.name}, concept detail`}
                onClick={(e) => e.stopPropagation()}
                transition={reduce ? { duration: 0 } : SOFT}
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
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </LayoutGroup>
    </section>
  );
}

export default function MadRack() {
  return (
    <LazyMotion features={domMax} strict>
    <div className="mad">
      <HeroRack />
      <TryOn />
      <Modes />
    </div>
    </LazyMotion>
  );
}
