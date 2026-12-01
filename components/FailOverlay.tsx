"use client";

import type { Slot } from "@/lib/types";
import Overlay, { BigButton } from "./Overlay";
import { HomeIcon, RestartIcon, SadFaceIcon } from "./icons";

/** Gap between one missed letter being revealed and the next. */
const REVEAL_STAGGER_MS = 350;
const REVEAL_START_MS = 450;

export default function FailOverlay({
  word,
  slots,
  onRestart,
  onHome,
}: {
  word: string;
  slots: Slot[];
  onRestart: () => void;
  onHome: () => void;
}) {
  let missedSoFar = 0;

  return (
    <Overlay testId="overlay-fail" tint="rgba(214, 69, 69, 0.88)">
      {/* One column, always: the picture sits right above its word, as it does
          in the game, so Vera can see the letters belong to the picture. */}
      <div className="flex w-full max-w-4xl flex-col items-center gap-4 spacious:gap-5">
        <SadFaceIcon className="animate-pop h-24 w-24 landscape:h-16 landscape:w-16 spacious:h-28 spacious:w-28" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/pictograms/${word}.png`}
          alt={word}
          width={160}
          height={160}
          data-testid="fail-image"
          className="h-32 w-32 rounded-[2rem] border-[5px] border-[color:var(--color-honey)] bg-white object-contain p-1 landscape:h-24 landscape:w-24 spacious:h-44 spacious:w-44"
        />

        <div className="flex w-full min-w-0 flex-col items-center gap-6 landscape:gap-4 spacious:gap-6">
          {/* Given and typed letters look like the normal tiles. The letters she
              still needed are blue with a thick border, so the eye goes there. */}
          <div
            data-testid="fail-word"
            className="flex w-full justify-center gap-1 [container-type:inline-size] roomy:gap-2"
          >
            {slots.map((slot, index) => {
              const missed = slot.blank && !slot.filled;
              const delay = missed
                ? REVEAL_START_MS + missedSoFar++ * REVEAL_STAGGER_MS
                : 0;
              return (
                <div
                  key={index}
                  data-testid={`fail-tile-${index}`}
                  data-missed={missed ? "true" : "false"}
                  style={{
                    fontSize: `min(3.5rem, ${70 / slots.length}cqw)`,
                    ...(missed ? { animationDelay: `${delay}ms` } : null),
                  }}
                  className={[
                    "flex aspect-[4/5] min-w-0 max-w-20 flex-1 items-center justify-center rounded-xl font-black uppercase",
                    missed
                      ? "animate-reveal border-b-[6px] border-[#12457a] bg-[#2f8fe0] text-white shadow-[inset_0_0_0_5px_#12457a,0_0_0_3px_#ffffff]"
                      : slot.blank
                        ? "border-b-[6px] border-[color:var(--color-go-edge)] bg-[color:var(--color-go)] text-white"
                        : "border-b-[6px] border-[color:var(--color-edge)] bg-white text-[color:var(--color-ink)]",
                  ].join(" ")}
                >
                  {slot.letter}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-6">
            <BigButton
              testId="btn-restart"
              label="try again"
              icon={<RestartIcon className="h-12 w-12" />}
              onClick={onRestart}
              className="border-[#d9a11e] bg-[color:var(--color-honey)]"
            />
            <BigButton
              testId="btn-home-overlay"
              label="home"
              icon={<HomeIcon className="h-12 w-12" />}
              onClick={onHome}
              className="border-[#cfc6b6] bg-white"
            />
          </div>
        </div>
      </div>
    </Overlay>
  );
}
