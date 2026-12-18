"use client";

import { useEffect, useRef, useState } from "react";
import {
  ALL_GAME_WORDS,
  loadHive,
  markSeen,
  newWords,
} from "@/lib/hive";
import { playClick, playSparkle } from "@/lib/sounds";
import HiveBackground from "./HiveBackground";
import { HomeIcon, StarIcon } from "./icons";

// Pointy-top hexagon, drawn as a clip-path.
const HEX_CLIP =
  "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)";

/** Time between one new picture popping in and the next. */
const POP_STEP_MS = 350;
const POP_MS = 500;
/** Space kept above the honeycomb for the home button. */
const HEADER = 84;
const MARGIN = 12;

interface Layout {
  cols: number;
  rows: number;
  size: number;
  width: number;
  height: number;
}

/** Fit the honeycomb to the screen: wide screens get wide rows, tall ones narrow. */
function computeLayout(w: number, h: number): Layout {
  const count = ALL_GAME_WORDS.length;
  const cols = w > h ? 8 : 5;
  const rows = Math.ceil(count / cols);
  const availW = w - MARGIN * 2;
  const availH = h - HEADER - MARGIN;
  // Cell width s, height 2s/sqrt(3), rows overlap so the pitch is 0.866 s.
  const size = Math.floor(
    Math.min(availW / (cols + 0.5), availH / (0.866 * (rows - 1) + 1.1547)),
  );
  return {
    cols,
    rows,
    size,
    width: size * (cols + 0.5),
    height: size * (0.866 * (rows - 1) + 1.1547),
  };
}

function useViewport() {
  const [view, setView] = useState(() => ({
    w: typeof window === "undefined" ? 1024 : window.innerWidth,
    h: typeof window === "undefined" ? 768 : window.innerHeight,
  }));
  useEffect(() => {
    const onResize = () =>
      setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return view;
}

export default function Hive({ onHome }: { onHome: () => void }) {
  // Read once: the words that are new now stay "new" for this visit, even
  // after they are marked as seen.
  const [snapshot] = useState(() => {
    const data = loadHive();
    return { data, fresh: newWords(data) };
  });
  const { data, fresh } = snapshot;
  const { w, h } = useViewport();
  const layout = computeLayout(w, h);
  const markedRef = useRef(false);

  // Each new picture pops in after the one before it, with a sparkle. When the
  // last has landed, the new words count as seen. Reduced motion skips it all.
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    const finish = () => {
      markedRef.current = true;
      markSeen();
    };
    if (still || fresh.length === 0) {
      finish();
    } else {
      fresh.forEach((_, i) => {
        timers.push(window.setTimeout(playSparkle, i * POP_STEP_MS));
      });
      timers.push(
        window.setTimeout(finish, (fresh.length - 1) * POP_STEP_MS + POP_MS),
      );
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [fresh]);

  const { cols, size } = layout;
  const cellH = size * 1.1547;

  return (
    <main className="fixed inset-0 overflow-hidden">
      <HiveBackground />
      <button
        type="button"
        data-testid="btn-hive-home"
        aria-label="home"
        onClick={() => {
          playClick();
          onHome();
        }}
        className="pressable absolute left-3 top-3 flex h-12 w-12 items-center justify-center rounded-full bg-white roomy:h-16 roomy:w-16"
      >
        <HomeIcon className="h-7 w-7 roomy:h-10 roomy:w-10" />
      </button>

      <div
        data-testid="hive-grid"
        className="absolute left-1/2 -translate-x-1/2"
        style={{
          top: HEADER + (h - HEADER - MARGIN - layout.height) / 2,
          width: layout.width,
          height: layout.height,
        }}
      >
        {ALL_GAME_WORDS.map((word, index) => {
          const count = data.counts[word] ?? 0;
          const state =
            count === 0
              ? "empty"
              : data.perfect.includes(word)
                ? "perfected"
                : "collected";
          const newIndex = fresh.indexOf(word);
          const isNew = newIndex !== -1;
          const row = Math.floor(index / cols);
          const col = index % cols;
          const left = col * size + (row & 1 ? size / 2 : 0);
          const top = row * size * 0.866;
          return (
            <div
              key={word}
              data-testid={`hive-cell-${word}`}
              data-state={state}
              data-new={isNew ? "true" : undefined}
              className="absolute"
              style={{ left, top, width: size, height: cellH }}
            >
              {/* The well is always there; a new picture pops in over it. */}
              {(state === "empty" || isNew) && (
                <Hex edge="#f0d98f" fill="#fff0c2" />
              )}
              {state !== "empty" && (
                <div
                  className={`absolute inset-0 ${isNew ? "animate-cell-pop" : ""}`}
                  style={
                    isNew
                      ? { animationDelay: `${newIndex * POP_STEP_MS}ms` }
                      : undefined
                  }
                >
                  <Hex
                    edge={state === "perfected" ? "#b07a0a" : "#d9a11e"}
                    fill={state === "perfected" ? "#ffd04d" : "#ffffff"}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/pictograms/${word}.png`}
                    alt=""
                    width={160}
                    height={160}
                    className="absolute object-contain"
                    style={{
                      left: "20%",
                      top: "22%",
                      width: "60%",
                      height: "56%",
                    }}
                  />
                  {state === "perfected" && (
                    <span
                      className="absolute drop-shadow-sm"
                      style={{ right: "10%", top: "4%", width: "38%", height: "33%" }}
                    >
                      <StarIcon earned className="h-full w-full" />
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}

/** A flat hexagon: an outer edge colour with the fill inset inside it. */
function Hex({ edge, fill }: { edge: string; fill: string }) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{ clipPath: HEX_CLIP, background: edge }}
      />
      <div
        className="absolute"
        style={{
          inset: "4%",
          clipPath: HEX_CLIP,
          background: fill,
        }}
      />
    </>
  );
}
