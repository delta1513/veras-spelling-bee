"use client";

import { useEffect, type CSSProperties } from "react";
import { playClick } from "@/lib/sounds";
import type { Difficulty } from "@/lib/types";
import HiveBackground from "./HiveBackground";
import { ALL_WORDS, DIFFICULTY_ORDER } from "@/lib/words";
import { ALL_GAME_WORDS, collectedCount, newWords, useHive } from "@/lib/hive";
import HoneyJar from "./HoneyJar";
import { PlusIcon } from "./icons";

/**
 * Difficulty is communicated by colour and by how many bees are on the button.
 * The words are there for whoever is helping, not for the player.
 */
export const LEVEL_STYLES: Record<Difficulty, { bees: number; className: string; edge: string; tilt: string }> = {
  easy: { bees: 1, className: "bg-[#5ec46f] border-[#3f9c50]", edge: "#3f9c50", tilt: "-0.6deg" },
  medium: { bees: 2, className: "bg-[#ffc83d] border-[#d9a11e]", edge: "#d9a11e", tilt: "0.5deg" },
  hard: { bees: 3, className: "bg-[#f28c28] border-[#c96f14]", edge: "#c96f14", tilt: "-0.4deg" },
  expert: { bees: 4, className: "bg-[#e05252] border-[#b73b3b]", edge: "#b73b3b", tilt: "0.6deg" },
};

export default function Landing({
  onStart,
  onHive,
  onAbout,
}: {
  onStart: (difficulty: Difficulty) => void;
  onHive: () => void;
  onAbout: () => void;
}) {
  const hive = useHive();
  const collected = collectedCount(hive);
  const hasNew = newWords(hive).length > 0;
  // Always a visible sliver once anything is collected.
  const fill =
    collected === 0
      ? 0
      : Math.max(0.12, collected / ALL_GAME_WORDS.length);

  // Warm the browser cache with every word picture while Vera picks a level,
  // so each picture appears at once when its word comes up, even on a first
  // visit. ALL_WORDS covers every difficulty's pool.
  useEffect(() => {
    for (const word of ALL_WORDS) {
      new Image().src = `/pictograms/${word}.png`;
    }
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-4 px-4 py-6 roomy:max-w-2xl roomy:gap-6 spacious:gap-3 spacious:py-3">
      <HiveBackground />
      <h1 className="animate-logo-breathe w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.svg"
          alt="Vera's Spelling Bee"
          width={880}
          height={236}
          className="animate-logo-sway mx-auto h-auto w-full spacious:max-w-md"
          data-testid="landing-logo"
        />
      </h1>

      <div className="flex w-full flex-col gap-5 roomy:gap-6">
        {DIFFICULTY_ORDER.map((difficulty) => {
          const { bees, className, edge, tilt } = LEVEL_STYLES[difficulty];
          return (
            <button
              key={difficulty}
              type="button"
              onClick={() => {
                playClick();
                onStart(difficulty);
              }}
              data-testid={`difficulty-${difficulty}`}
              aria-label={difficulty}
              style={{ "--scrap-edge": edge, "--scrap-tilt": tilt } as CSSProperties}
              className={`scrap-btn relative flex min-h-20 items-center justify-center gap-2 px-4 text-4xl roomy:min-h-28 roomy:gap-4 spacious:min-h-[5.5rem] ${className}`}
            >
              {Array.from({ length: bees }, (_, i) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={i}
                  src="/icons/bee.svg"
                  alt=""
                  width={52}
                  height={52}
                  className="h-12 w-12 object-contain roomy:h-16 roomy:w-16"
                />
              ))}
            </button>
          );
        })}
      </div>

      {/* The blue question mark floats in the bottom-left corner, opposite the jar. */}
      <button
        type="button"
        onClick={() => {
          playClick();
          onAbout();
        }}
        data-testid="btn-about"
        aria-label="about"
        style={{ "--scrap-edge": "var(--color-honey-edge)", "--scrap-tilt": "2deg" } as CSSProperties}
        className="scrap-btn fixed bottom-5 left-4 z-20 flex h-24 w-24 items-center justify-center bg-[color:var(--color-honey-light)] roomy:bottom-6 roomy:left-6 roomy:h-36 roomy:w-36 spacious:h-28 spacious:w-28"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/about.svg"
          alt=""
          width={72}
          height={72}
          className="h-[4.5rem] w-[4.5rem] roomy:h-28 roomy:w-28 spacious:h-[5.25rem] spacious:w-[5.25rem]"
        />
      </button>

      {/* Floats in the bottom-right corner, over the page. */}
      <button
        type="button"
        onClick={() => {
          playClick();
          onHive();
        }}
        data-testid="btn-hive"
        aria-label="hive"
        data-new={hasNew ? "true" : "false"}
        style={{ "--scrap-edge": "var(--color-honey-edge)", "--scrap-tilt": "-2deg" } as CSSProperties}
        className={`scrap-btn fixed bottom-5 right-4 z-20 flex h-24 w-24 items-center justify-center bg-[color:var(--color-honey-light)] roomy:bottom-6 roomy:right-6 roomy:h-36 roomy:w-36 spacious:h-28 spacious:w-28 ${hasNew ? "animate-jar-wiggle" : ""}`}
      >
        <HoneyJar
          fill={fill}
          className="h-[4.5rem] w-[4.5rem] roomy:h-28 roomy:w-28 spacious:h-[5.25rem] spacious:w-[5.25rem]"
        />
        {hasNew && (
          <span
            data-testid="hive-new-badge"
            className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[color:var(--color-go)] shadow-md roomy:h-12 roomy:w-12"
          >
            <PlusIcon className="h-5 w-5 roomy:h-7 roomy:w-7" />
          </span>
        )}
      </button>
    </main>
  );
}
