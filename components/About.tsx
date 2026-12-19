"use client";

import { useEffect } from "react";
import { playClick } from "@/lib/sounds";
import { CloseIcon } from "./icons";

/**
 * The About note, for whoever helps Vera. She does not need to read it, so
 * it is only ever opened on purpose from the blue question mark. It is a
 * scrapbook page in the app's colours, with the handwriting font.
 */
export default function About({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      data-testid="about-backdrop"
      className="animate-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#3d2a0e]/55 p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          playClick();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="about-modal"
        className="animate-overlay-grow relative max-h-full w-full max-w-2xl overflow-y-auto rounded-[2rem] border-[3.5px] border-[#3f3f47] bg-[color:var(--color-hive)] px-6 pb-5 pt-5 shadow-[0_8px_0_0_var(--color-honey-edge),0_8px_0_3.5px_#3f3f47]"
        style={{ borderRadius: "34px 40px 32px 38px / 38px 32px 40px 34px" }}
      >
        <button
          type="button"
          data-testid="about-close"
          aria-label="close"
          onClick={() => {
            playClick();
            onClose();
          }}
          className="pressable sticky left-0 top-0 float-left mr-3 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white"
        >
          <CloseIcon className="h-9 w-9" />
        </button>

        <h2
          data-testid="about-title"
          className="font-[family-name:var(--font-gloria)] text-3xl leading-tight text-[color:var(--color-ink)] roomy:text-4xl"
        >
          What is this site?
        </h2>

        <div
          data-testid="about-body"
          className="clear-both mt-3 flex flex-col gap-3 font-[family-name:var(--font-gloria)] text-lg leading-snug text-[color:var(--color-ink)] roomy:text-xl"
        >
          <p>
            This website is a small spelling game that I made for my Mum, Vera.
          </p>
          <p>
            Vera is a stroke victim who is learning to talk and spell again, and
            I thought that a spelling bee would help her to keep her brain
            active, and eventually get her to be able to type things again.
          </p>
          <p>
            This app is a collection of many other apps that you can find at her{" "}
            <a
              href="https://vera.deltadelta.dev"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#2f86c4] underline decoration-wavy underline-offset-4"
            >
              personal dashboard
            </a>
            .
          </p>
          <p>
            This website, along with her other ones are fully vibe-coded by me,
            her Son, Marcus, and you can find my website at{" "}
            <a
              href="https://deltadelta.dev"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#2f86c4] underline decoration-wavy underline-offset-4"
            >
              deltadelta.dev
            </a>
            .
          </p>
          <p className="flex items-center gap-2">
            Enjoy!
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/scrap-heart.svg"
              alt=""
              width={56}
              height={56}
              data-testid="about-heart"
              className="animate-heart-rock h-14 w-14"
            />
          </p>
        </div>

        <hr
          className="my-4 border-0 border-t-[3.5px] border-dashed border-[color:var(--color-honey-edge)]"
          data-testid="about-divider"
        />

        <p className="text-[11px] leading-snug text-[color:var(--color-ink)]/60">
          Pictograms by Sergio Palao for ARASAAC (arasaac.org), owned by Gobierno
          de Aragón, licensed CC BY-NC-SA.
        </p>
      </div>
    </div>
  );
}
