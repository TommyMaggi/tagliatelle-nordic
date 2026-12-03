"use client";

import { useEffect, useState } from "react";

const TYPE_MS = 45;
const HOLD_MS = 2200;
const ERASE_MS = 25;
const PAUSE_MS = 180;

type Props = {
  phrases: string[];
  /** Fixed text after the rotating phrase (not animated). */
  suffix?: string;
  className?: string;
};

// Erases the current phrase character by character, then types the next one.
// Layout is reserved by an invisible stack of every phrase in the same grid cell,
// so the box is always as tall as the longest phrase and never jumps.
export default function EraseRotator({ phrases, suffix = "", className }: Props) {
  const [text, setText] = useState(phrases[0] ?? "");
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    if (phrases.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let idx = 0;
    let len = phrases[0].length;
    let mode: "hold" | "erase" | "type" = "hold";
    let timer: ReturnType<typeof setTimeout>;

    const step = () => {
      if (mode === "hold") {
        mode = "erase";
        setErasing(true);
        timer = setTimeout(step, PAUSE_MS);
      } else if (mode === "erase") {
        if (len > 0) {
          len -= 1;
          setText(phrases[idx].slice(0, len));
          timer = setTimeout(step, ERASE_MS);
        } else {
          idx = (idx + 1) % phrases.length;
          mode = "type";
          setErasing(false);
          timer = setTimeout(step, PAUSE_MS);
        }
      } else {
        if (len < phrases[idx].length) {
          len += 1;
          setText(phrases[idx].slice(0, len));
          timer = setTimeout(step, TYPE_MS);
        } else {
          mode = "hold";
          timer = setTimeout(step, HOLD_MS);
        }
      }
    };

    timer = setTimeout(step, HOLD_MS);
    return () => clearTimeout(timer);
  }, [phrases]);

  return (
    <span className={`erase ${className ?? ""}`.trim()}>
      <span className="sr-only">{phrases.map((p) => p + suffix).join(" ")}</span>
      <span className="erase-stack" aria-hidden="true">
        {phrases.map((p) => (
          <span key={p} className="erase-size">
            {p + suffix}
          </span>
        ))}
        <span className="erase-live">
          <span className="erase-rot">{text}</span>
          <span className={`erase-caret${erasing ? " is-erasing" : ""}`} />
          {suffix ? <span className="erase-suffix">{suffix}</span> : null}
        </span>
      </span>
    </span>
  );
}
