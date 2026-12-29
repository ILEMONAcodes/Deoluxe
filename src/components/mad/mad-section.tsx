"use client";

import dynamic from "next/dynamic";

/**
 * Lazy shell: the motion-heavy mad rack is code-split out of the home
 * first-load bundle and only fetched when this section mounts.
 */
const MadRack = dynamic(() => import("./mad-rack"), {
  ssr: false,
  loading: () => (
    <section className="mad-rack mad-loading" aria-label="Concept rack loading">
      <p className="eyebrow">The rack · concepts</p>
      <h2>Slide one along the rod.</h2>
    </section>
  ),
});

export function MadSection() {
  return <MadRack />;
}
