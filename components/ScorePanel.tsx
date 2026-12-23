"use client";

import { useEffect, useRef, useState } from "react";
import { playStar } from "@/lib/sounds";
import Confetti from "./Confetti";
import { CheckIcon, CrossIcon, LightbulbIcon, StarIcon } from "./icons";

export interface RoundStats {
  /** Lightbulb taps across the whole round. */
  hints: number;
  /** Wrong letters tapped across the whole round. */
  wrong: number;
  /** Words finished. */
  right: number;
  score: number;
  maxScore: number;
}

type Score = Pick<RoundStats, "score" | "maxScore">;

const COUNT_MS = 1500;
const FIRST_STAR_MS = 400;
const STAR_GAP_MS = 450;
export const STAR_COUNT = 3;

/** The share of the best possible score, as a whole percentage. */
export function percentOf({ score, maxScore }: Score): number {
  return maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
}

/** Perfect is 3 stars, 70% or more is 2, and a finished round always gets 1. */
export function starsFor({ score, maxScore }: Score): number {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 1) return 3;
  if (ratio >= 0.7) return 2;
  return 1;
}

/**
 * Score card for the trophy screen. No sentences: each row is an icon and a
 * number, and three stars pop in to show how close the round was to perfect.
 * On a new high score, confetti bursts from the stars as the last one lands.
 */
export default function ScorePanel({
  stats,
  newBest,
}: {
  stats: RoundStats;
  newBest: boolean;
}) {
  const target = percentOf(stats);
  const earnedCount = starsFor(stats);
  const [shownStars, setShownStars] = useState(0);
  const [shown, setShown] = useState(0);
  const starsRef = useRef<HTMLDivElement>(null);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      // Everything at once, silently.
      const id = window.requestAnimationFrame(() => {
        setShownStars(STAR_COUNT);
        setShown(target);
      });
      return () => window.cancelAnimationFrame(id);
    }

    const timers: number[] = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      timers.push(
        window.setTimeout(() => {
          setShownStars(i + 1);
          if (i < earnedCount) playStar(i);
          if (newBest && i === STAR_COUNT - 1 && starsRef.current) {
            const box = starsRef.current.getBoundingClientRect();
            setBurst({
              x: box.left + box.width / 2,
              y: box.top + box.height / 2,
            });
          }
        }, FIRST_STAR_MS + i * STAR_GAP_MS),
      );
    }

    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min((now - start) / COUNT_MS, 1);
      setShown(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    timers.push(
      window.setTimeout(() => {
        frame = window.requestAnimationFrame(tick);
      }, FIRST_STAR_MS),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.cancelAnimationFrame(frame);
    };
  }, [target, earnedCount, newBest]);

  const rows = [
    {
      id: "hints",
      value: stats.hints,
      sign: "-",
      color: "text-[color:var(--color-stop)]",
      icon: <LightbulbIcon lit className="h-10 w-10" />,
    },
    {
      id: "wrong",
      value: stats.wrong,
      sign: "-",
      color: "text-[color:var(--color-stop)]",
      icon: <CrossIcon className="h-10 w-10" />,
    },
    {
      id: "right",
      value: stats.right,
      sign: "+",
      color: "text-[color:var(--color-go)]",
      icon: <CheckIcon className="h-10 w-10" />,
    },
  ];

  return (
    <section
      data-testid="score-panel"
      data-score={stats.score}
      data-max-score={stats.maxScore}
      data-percent={target}
      data-new-best={newBest}
      className="flex w-full max-w-xs flex-col gap-5 rounded-3xl bg-white/90 p-5 shadow-lg roomy:max-w-sm roomy:p-7"
    >
      <table className="w-full border-separate border-spacing-y-2">
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              data-testid={`score-row-${row.id}`}
              data-value={row.value}
              aria-label={row.id}
              className="[&>td]:bg-[color:var(--color-hive)] [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl"
            >
              <td className="w-16 py-2 pl-4 align-middle">{row.icon}</td>
              <td className={`py-2 pr-5 text-right align-middle text-4xl font-black tabular-nums ${row.color}`}>
                {row.sign}
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col items-center gap-1">
        <div
          ref={starsRef}
          data-testid="score-stars"
          data-stars={earnedCount}
          className="flex items-end justify-center gap-2"
        >
          {Array.from({ length: STAR_COUNT }, (_, i) => {
            const earned = i < earnedCount;
            const visible = i < shownStars;
            return (
              <div
                key={i}
                data-testid={`score-star-${i}`}
                data-earned={earned}
                data-shown={visible}
                // The middle star sits a little higher, like a crown.
                className={`${i === 1 ? "-translate-y-2" : ""} ${
                  visible ? "animate-star-pop" : "opacity-0"
                } ${visible && !earned ? "opacity-60" : ""}`}
              >
                <StarIcon earned={earned} className="h-20 w-20 roomy:h-24 roomy:w-24" />
              </div>
            );
          })}
        </div>
        <p
          data-testid="score-percent"
          className="text-center text-xl font-black tabular-nums text-[color:var(--color-ink)]/70"
        >
          {Math.round(shown)}%
        </p>
      </div>

      {burst && <Confetti x={burst.x} y={burst.y} />}
    </section>
  );
}
