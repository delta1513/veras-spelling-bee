"use client";

import { useEffect, useRef, useState } from "react";
import { SparkleIcon } from "./icons";

/** Wordle's QWERTY layout, which matches a phone keyboard closely enough to transfer. */
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"] as const;

/** How long the green/red flash class stays on a pressed key. */
const FLASH_MS = 450;
/** Gap between one hinted key fading out and the next. */
const HINT_STAGGER_MS = 70;

export type PressResult = "right" | "wrong" | undefined;

export default function Keyboard({
  disabled,
  onPress,
  locked,
  hintBatch = [],
}: {
  /** Letters already tried and wrong for this word. */
  disabled: ReadonlySet<string>;
  /** Reports whether the press was right or wrong so the key can flash. */
  onPress: (letter: string, keyRect: DOMRect) => PressResult;
  /** True while an overlay is up, so stray taps do nothing. */
  locked: boolean;
  /** Keys the latest hint just greyed, in the order they fade out. */
  hintBatch?: readonly string[];
}) {
  // The flash is visual only. Whether a key is disabled comes from `disabled`,
  // which changes the instant it is pressed; the flash is drawn on top.
  const [flash, setFlash] = useState<Record<string, "right" | "wrong">>({});
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  const handleClick = (letter: string, button: HTMLButtonElement) => {
    const result = onPress(letter, button.getBoundingClientRect());
    if (!result) return;
    setFlash((previous) => ({ ...previous, [letter]: result }));
    timers.current.push(
      window.setTimeout(() => {
        setFlash((previous) => {
          const next = { ...previous };
          delete next[letter];
          return next;
        });
      }, FLASH_MS),
    );
  };

  return (
    <div
      className="flex w-full flex-col gap-1.5 roomy:gap-2.5 spacious:gap-3"
      data-testid="keyboard"
    >
      {ROWS.map((row) => (
        <div
          key={row}
          className="flex justify-center gap-1 roomy:gap-2 spacious:gap-2.5"
        >
          {[...row].map((letter) => {
            const isDisabled = disabled.has(letter);
            const hintOrder = hintBatch.indexOf(letter);
            const hinted = isDisabled && hintOrder !== -1;
            const flashKind = flash[letter];
            const delay = `${hintOrder * HINT_STAGGER_MS}ms`;
            return (
              <button
                key={letter}
                type="button"
                data-testid={`key-${letter}`}
                data-disabled={isDisabled ? "true" : "false"}
                aria-label={letter}
                disabled={isDisabled || locked}
                onClick={(event) => handleClick(letter, event.currentTarget)}
                style={hinted ? { animationDelay: delay } : undefined}
                className={[
                  // Deliberately lighter than the word tiles (font-black): the
                  // keys are things to press, the word is the thing being
                  // built, and matching weights made the two read as one.
                  "relative flex-1 rounded-lg font-medium uppercase",
                  "min-h-12 max-w-11 text-xl",
                  // Landscape keeps the portrait key height — it is already
                  // well over double the phone size, and the extra vertical
                  // room is needed for the picture.
                  "roomy:min-h-20 roomy:max-w-20 roomy:rounded-xl roomy:text-4xl",
                  "spacious:max-w-24 spacious:rounded-2xl spacious:text-5xl",
                  // Greyed keys are flat: no edge, no shadow, nothing to press.
                  isDisabled
                    ? "border-b-0 bg-[#d6d0c6] text-[#9a9388]"
                    : "pressable bg-white text-[color:var(--color-ink)]",
                  flashKind === "right" ? "animate-key-right" : "",
                  flashKind === "wrong" ? "animate-key-wrong" : "",
                  hinted ? "animate-key-fade" : "",
                ].join(" ")}
              >
                {letter}
                {hinted && (
                  <SparkleIcon
                    className="animate-key-sparkle pointer-events-none absolute -right-1 -top-1 h-5 w-5 roomy:h-9 roomy:w-9"
                    style={{ animationDelay: delay }}
                  />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
