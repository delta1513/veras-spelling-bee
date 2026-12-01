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
      {/* Portrait: one column. Landscape: face and picture left, word and buttons right. */}
      <div className="flex w-full max-w-4xl flex-col items-center gap-5 landscape:flex-row landscape:justify-center landscape:gap-10">
        <div className="flex flex-col items-center gap-4 landscape:gap-3">
          <SadFaceIcon className="animate-pop h-28 w-28 landscape:h-24 landscape:w-24 spacious:h-40 spacious:w-40" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/pictograms/${word}.png`}
            alt={word}
            width={160}
            height={160}
            data-testid="fail-image"
            className="h-32 w-32 rounded-2xl bg-white object-contain p-1 landscape:h-28 landscape:w-28 spacious:h-44 spacious:w-44"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-6 landscape:gap-5">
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
