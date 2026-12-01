"use client";

import type { Slot } from "@/lib/types";
import { cursorIndex } from "@/lib/words";
import { CursorArrowIcon } from "./icons";

/**
 * Long words (xylophone) have to shrink to stay on one line on a phone. A
 * tablet has the width to spare, so the tiles grow back there.
 */
function tileSize(length: number) {
  if (length > 7) {
    return {
      width: "w-8 roomy:w-16",
      box: "h-11 text-2xl roomy:h-20 roomy:text-5xl spacious:h-16 spacious:text-4xl",
    };
  }
  if (length > 5) {
    return {
      width: "w-10 roomy:w-20",
      box: "h-14 text-3xl roomy:h-24 roomy:text-6xl spacious:h-20 spacious:text-5xl",
    };
  }
  return {
    width: "w-12 roomy:w-24",
    box: "h-16 text-4xl roomy:h-28 roomy:text-7xl spacious:h-24 spacious:text-6xl",
  };
}

export default function WordDisplay({
  slots,
  shake,
  speakingIndex = null,
  onTileTap,
  flying,
  celebrating = false,
}: {
  slots: Slot[];
  shake: boolean;
  /** The tile whose letter is being read aloud, if any. */
  speakingIndex?: number | null;
  /** A tile was tapped. The game decides what, if anything, to say. */
  onTileTap?: (index: number) => void;
  /** Tiles whose letter is still flying in from the key; they stay blank-looking. */
  flying?: ReadonlySet<number>;
  /** The word is finished: once the last letter lands, the tiles ripple green. */
  celebrating?: boolean;
}) {
  // Wait for the last letter to land before the ripple starts.
  const rippling = celebrating && (flying?.size ?? 0) === 0;
  // The whole ripple has to fit in the ~750ms left after the flight.
  const stagger =
    slots.length > 1 ? Math.min(90, Math.floor(750 / (slots.length - 1))) : 0;
  const cursor = cursorIndex(slots);
  const { width, box } = tileSize(slots.length);

  return (
    <div className={shake ? "animate-shake" : undefined} data-testid="word">
      {/* The arrow track sits above the tiles so it can line up with one of them. */}
      <div className="pointer-events-none relative z-10 flex justify-center gap-1 roomy:gap-2" aria-hidden="true">
        {slots.map((_, index) => (
          <div
            key={index}
            className={`flex h-7 justify-center roomy:h-10 spacious:h-8 ${width}`}
          >
            {index === cursor && (
              <span
                className="animate-bob relative z-10"
                data-testid="cursor-arrow"
                data-cursor-index={index}
              >
                <CursorArrowIcon className="h-6 w-6 roomy:h-9 roomy:w-9" />
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-center gap-1 roomy:gap-2">
        {slots.map((slot, index) => {
          const hidden = slot.blank && !slot.filled;
          const justFilled = slot.blank && slot.filled;
          // While the letter flies in, the tile keeps its empty look; it is
          // already "filled" as far as the game and data-filled are concerned.
          const inFlight = justFilled && !!flying?.has(index);
          const wellLook = hidden || inFlight;
          const ripple = rippling && !wellLook;
          const talking = speakingIndex === index;
          return (
            <div key={index} className={`relative ${width}`}>
              {/* The halo comes first in the DOM so the tile paints over it. */}
              {talking && !wellLook && (
                <span
                  aria-hidden="true"
                  data-testid={`halo-${index}`}
                  className="animate-halo pointer-events-none absolute -inset-1 rounded-2xl bg-[#4aa3df]"
                />
              )}
              <button
                type="button"
                data-testid={`tile-${index}`}
                data-blank={slot.blank ? "true" : "false"}
                data-filled={hidden ? "false" : "true"}
                data-speaking={talking ? "true" : "false"}
                aria-label={wellLook ? "say letter" : slot.letter}
                onClick={() => onTileTap?.(index)}
                style={
                  ripple
                    ? ({
                        animationDelay: `${index * stagger}ms`,
                        "--ripple-from": justFilled ? "#35b14a" : "#ffffff",
                        "--ripple-text": justFilled ? "#ffffff" : "#2b2118",
                        "--ripple-edge": justFilled ? "#23893a" : "#e3d5bb",
                      } as React.CSSProperties)
                    : undefined
                }
                className={[
                  "relative flex w-full touch-manipulation items-center justify-center rounded-xl font-black uppercase transition-transform active:translate-y-0.5",
                  box,
                  wellLook && talking
                    ? "animate-talk border-4 border-dashed border-[#4aa3df] bg-[#e6f3fc] shadow-[inset_0_3px_6px_rgb(74_163_223/0.3)]"
                    : wellLook
                      ? "animate-breathe border-4 border-dashed border-[color:var(--color-honey-deep)] bg-[color:var(--color-honey-light)] shadow-[inset_0_3px_6px_rgb(180_120_0/0.25)]"
                      : ripple
                        ? "animate-ripple border-b-[6px] border-[color:var(--color-go-edge)] bg-[color:var(--color-go)] text-white roomy:border-b-8"
                        : justFilled
                          ? "animate-pop border-b-[6px] border-[color:var(--color-go-edge)] bg-[color:var(--color-go)] text-white roomy:border-b-8"
                          : "border-b-[6px] border-[color:var(--color-edge)] bg-white text-[color:var(--color-ink)] roomy:border-b-8",
                ].join(" ")}
              >
                {wellLook ? "" : slot.letter}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
