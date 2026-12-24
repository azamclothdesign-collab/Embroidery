"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import type { Ad } from "@/lib/types";

/** Moves through the ads, each for its own number of seconds. Waits while the visitor points at or focuses one. */
export function useAdRotation(ads: Ad[]) {
  const reduce = useReducedMotion() === true;
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState<boolean | null>(null);
  const count = ads.length;
  const current = count === 0 ? 0 : index % count;
  // Visitors who asked for less motion start on a still ad and can press play.
  const paused = stopped ?? reduce;
  const seconds = ads[current]?.seconds;

  useEffect(() => {
    if (count < 2 || paused || held || seconds === undefined) return;
    const timer = window.setTimeout(() => setIndex((current + 1) % count), seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [count, current, held, paused, seconds]);

  return { current, next: count === 0 ? 0 : (current + 1) % count, paused, togglePause: () => setStopped(!paused), hold: setHeld };
}
