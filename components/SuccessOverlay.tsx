"use client";

import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/flyLetter";
import Overlay, { BigButton } from "./Overlay";
import { CheckIcon, PlayIcon } from "./icons";

/** The picture grows from its place in the game into the overlay. */
const FLIP_MS = 500;
/** Gap between one letter bouncing in and the next. */
const LETTER_STAGGER_MS = 120;
const LETTER_MS = 350;

export default function SuccessOverlay({
  word,
  onNext,
}: {
  word: string;
  onNext: () => void;
}) {
  const imageRef = useRef<HTMLImageElement>(null);

  // FLIP: start the overlay picture exactly over the game picture, then let it
  // glide to its own place.
  useLayoutEffect(() => {
    const image = imageRef.current;
    const source = document.querySelector<HTMLElement>(
      '[data-testid="word-image"]',
    );
    if (!image || !source || prefersReducedMotion()) return;
    if (!("animate" in image)) return;

    // The overlay content is still scaling in, which skews what we measure.
    // Undo its current scale about its centre to get the settled position.
    const content = image.closest<HTMLElement>("[data-overlay-content]");
    const target = image.getBoundingClientRect();
    let { left, top, width, height } = target;
    if (content && content.offsetWidth > 0) {
      const box = content.getBoundingClientRect();
      const scale = box.width / content.offsetWidth;
      if (scale > 0 && Math.abs(scale - 1) > 0.001) {
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        left = cx + (left - cx) / scale;
        top = cy + (top - cy) / scale;
        width /= scale;
        height /= scale;
      }
    }
    const from = source.getBoundingClientRect();
    if (!width || !height) return;

    const dx = from.left + from.width / 2 - (left + width / 2);
    const dy = from.top + from.height / 2 - (top + height / 2);
    const animation = image.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${from.width / width}, ${from.height / height})`,
        },
        { transform: "translate(0, 0) scale(1, 1)" },
      ],
      { duration: FLIP_MS, easing: "cubic-bezier(0.3, 0.8, 0.3, 1)", fill: "backwards" },
    );
    return () => animation.cancel();
  }, []);

  const letters = [...word];
  const lettersStart = FLIP_MS;
  const buttonDelay =
    lettersStart + (letters.length - 1) * LETTER_STAGGER_MS + LETTER_MS;

  return (
    <Overlay testId="overlay-success" tint="rgba(53, 177, 74, 0.88)">
      <CheckIcon className="animate-pop h-28 w-28 spacious:h-20 spacious:w-20" />

      {/* The picture and the finished word together: the reward is seeing them match. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={`/pictograms/${word}.png`}
        alt={word}
        width={140}
        height={140}
        data-testid="success-image"
        className="relative z-10 h-32 w-32 rounded-2xl bg-white object-contain p-1 spacious:h-44 spacious:w-44"
      />
      <p
        data-testid="success-word"
        className="text-4xl roomy:text-6xl font-black uppercase tracking-widest text-white"
      >
        {letters.map((letter, index) => (
          <span
            key={index}
            className="animate-letter-bounce"
            style={{ animationDelay: `${lettersStart + index * LETTER_STAGGER_MS}ms` }}
          >
            {letter}
          </span>
        ))}
      </p>

      <div
        className="animate-appear"
        style={{ animationDelay: `${buttonDelay}ms` }}
      >
        <BigButton
          testId="btn-next"
          label="next"
          icon={<PlayIcon className="h-12 w-12" />}
          onClick={onNext}
          className="border-[#d9a11e] bg-[color:var(--color-honey)]"
        />
      </div>
    </Overlay>
  );
}
