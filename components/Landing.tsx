"use client";

import { useEffect } from "react";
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
export const LEVEL_STYLES: Record<Difficulty, { bees: number; className: string }> = {
  easy: { bees: 1, className: "bg-[#5ec46f] border-[#3f9c50]" },
  medium: { bees: 2, className: "bg-[#ffc83d] border-[#d9a11e]" },
  hard: { bees: 3, className: "bg-[#f28c28] border-[#c96f14]" },
  expert: { bees: 4, className: "bg-[#e05252] border-[#b73b3b]" },
};

export default function Landing({
  onStart,
  onHive,
}: {
  onStart: (difficulty: Difficulty) => void;
  onHive: () => void;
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

      <div className="flex items-center justify-center gap-8 roomy:gap-12 spacious:gap-10">
        <button
          type="button"
          onClick={() => {
            playClick();
            onHive();
          }}
          data-testid="btn-hive"
          aria-label="hive"
          data-new={hasNew ? "true" : "false"}
          className={`pressable relative flex h-24 w-24 items-center justify-center rounded-3xl bg-[color:var(--color-honey-light)] [--pressable-edge:var(--color-honey-edge)] roomy:h-36 roomy:w-36 spacious:h-28 spacious:w-28 ${hasNew ? "animate-jar-wiggle" : ""}`}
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

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pictograms/bee.png"
          alt="Bee"
          width={160}
          height={160}
          className="h-36 w-36 object-contain drop-shadow-sm roomy:h-48 roomy:w-48 spacious:h-28 spacious:w-28"
          data-testid="landing-bee"
        />
      </div>

      <div className="flex w-full flex-col gap-3">
        {DIFFICULTY_ORDER.map((difficulty) => {
          const { bees, className } = LEVEL_STYLES[difficulty];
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
              className={`flex min-h-20 items-center justify-center gap-2 rounded-3xl border-b-8 px-4 text-4xl shadow-md active:translate-y-1 active:border-b-4 roomy:min-h-28 roomy:gap-4 spacious:min-h-[5.5rem] ${className}`}
            >
              {Array.from({ length: bees }, (_, i) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={i}
                  src="/pictograms/bee.png"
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

      <p className="mt-auto pt-4 text-center text-[10px] leading-snug text-[color:var(--color-ink)]/50">
        Pictograms by Sergio Palao for ARASAAC (arasaac.org), owned by Gobierno
        de Aragón, licensed CC BY-NC-SA.
      </p>
    </main>
  );
}
