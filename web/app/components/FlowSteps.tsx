"use client";

import { useState } from "react";

export type FlowStep = { n: string; who: string; title: string; body: string; proof: string };

/** The five steps. Side by side they open together, so no card leaves a gap under the others; stacked, one at a time. */
export default function FlowSteps({ steps }: { steps: FlowStep[] }) {
  const [open, setOpen] = useState<string[]>([]);

  function toggle(n: string) {
    const sideBySide = window.matchMedia("(min-width: 901px)").matches;
    if (sideBySide) setOpen(open.includes(n) ? [] : steps.map((s) => s.n));
    else setOpen(open.includes(n) ? open.filter((x) => x !== n) : [...open, n]);
  }

  return (
    <ol className="flow" aria-label="How a dossier is made">
      {steps.map((s) => (
        <li key={s.n} className={`flow-step who-${s.who === "CREEM" ? "creem" : s.who.startsWith("Keenable") ? "keenable" : "other"}`}>
          <details open={open.includes(s.n)}>
            <summary
              onClick={(e) => {
                e.preventDefault();
                toggle(s.n);
              }}
            >
              <span className="flow-n">{s.n}</span>
              <span className="flow-who">{s.who}</span>
              <strong>{s.title}</strong>
            </summary>
            <div className="flow-more">
              <p>{s.body}</p>
              <span className="flow-proof">{s.proof}</span>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
