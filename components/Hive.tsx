"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ALL_GAME_WORDS,
  loadHive,
  markSeen,
  newWords,
} from "@/lib/hive";
import { playClick, playSparkle } from "@/lib/sounds";
import HiveBackground from "./HiveBackground";
import { useSpeakWord } from "@/lib/speech";
import { CloseIcon, HomeIcon } from "./icons";

// Pointy-top hexagon, drawn as a clip-path.
const HEX_CLIP =
  "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)";

/** Time between one new picture popping in and the next. */
const POP_STEP_MS = 350;
const POP_MS = 500;
/** Space kept above the honeycomb for the home button. */
const HEADER = 84;
const MARGIN = 12;
const MODAL_MS = 350;
/** The open hexagon takes this share of the shorter side of the screen. */
const MODAL_SHARE = 0.88;
const HEX_RATIO = 1.1547;
const CLOSE_SIZE = 72;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface OpenTile {
  word: string;
  state: "collected" | "perfected";
  /** Where the tile sits on screen, so the hexagon can grow from it. */
  from: Box;
}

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
  const [open, setOpen] = useState<OpenTile | null>(null);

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
            <Cell
              key={word}
              word={word}
              state={state}
              isNew={isNew}
              lifted={open?.word === word}
              onOpen={(from) => {
                if (state === "empty" || open) return;
                playClick();
                setOpen({ word, state, from });
              }}
              style={{ left, top, width: size, height: cellH }}
              popDelay={newIndex * POP_STEP_MS}
            />
          );
        })}
      </div>

      {open && (
        <Modal
          key={open.word}
          tile={open}
          view={{ w, h }}
          onClosed={() => setOpen(null)}
        />
      )}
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

type CellProps = {
  word: string;
  state: "empty" | "collected" | "perfected";
  isNew: boolean;
  /** The tile is out of its place, shown big in the modal. */
  lifted: boolean;
  onOpen: (from: Box) => void;
  style: React.CSSProperties;
  popDelay: number;
};

/** One honeycomb cell. A claimed one is a button; an empty one is flat. */
function Cell({ word, state, isNew, lifted, onOpen, style, popDelay }: CellProps) {
  const claimed = state !== "empty";
  const showPicture = claimed && !lifted;
  const common = {
    "data-testid": `hive-cell-${word}`,
    "data-state": state,
    "data-new": isNew ? "true" : undefined,
    style,
  };
  const inner = (
    <>
      {/* The well is always there; a new picture pops in over it. */}
      {(!claimed || isNew || lifted) && <Hex edge="#f0d98f" fill="#fff0c2" />}
      {showPicture && (
        <div
          className={`absolute inset-0 ${isNew ? "animate-cell-pop" : ""}`}
          style={
            isNew ? { animationDelay: `${popDelay}ms` } : undefined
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
            style={{ left: "20%", top: "22%", width: "60%", height: "56%" }}
          />
        </div>
      )}
      {/* Touches land on the hexagon only, not on its corners. */}
      <span
        className="pointer-events-auto absolute inset-0"
        style={{ clipPath: HEX_CLIP }}
      />
    </>
  );
  if (!claimed) {
    return (
      <div {...common} className="pointer-events-none absolute">
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      {...common}
      aria-label={word}
      onClick={(event) => onOpen(toBox(event.currentTarget.getBoundingClientRect()))}
      className="pointer-events-none absolute touch-manipulation transition-transform duration-100 active:scale-95"
    >
      {inner}
    </button>
  );
}

function toBox(rect: DOMRect): Box {
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

/** Where a box ends up when it grows from the tile's box to its own. */
function flipFrom(to: Box, from: Box): string {
  const scale = from.width / to.width;
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`;
}

function still() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Modal({
  tile,
  view,
  onClosed,
}: {
  tile: OpenTile;
  view: { w: number; h: number };
  onClosed: () => void;
}) {
  const { word, state, from } = tile;
  const { speaking, speak, stop } = useSpeakWord();
  const hexRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const opening = useRef<Animation | null>(null);
  const [ready, setReady] = useState(() => still());

  // The hexagon fits inside the screen, as big as the shorter side allows.
  const width = Math.floor(
    Math.min(view.w * MODAL_SHARE, (view.h * MODAL_SHARE) / HEX_RATIO),
  );
  const height = Math.round(width * HEX_RATIO);
  const box: Box = {
    left: Math.round((view.w - width) / 2),
    top: Math.round((view.h - height) / 2),
    width,
    height,
  };
  // The close button sits at the top-left of the hexagon's area, a little
  // over its edge, and never off the screen.
  const closeLeft = Math.max(8, box.left - 8);
  const closeTop = Math.max(8, box.top + Math.round(height * 0.04));

  // Grow out of the tile; once it has landed, say the word.
  useLayoutEffect(() => {
    const hex = hexRef.current;
    if (!hex) return;
    if (still()) {
      speak(word);
      return;
    }
    const grow = hex.animate(
      [{ transform: flipFrom(box, from) }, { transform: "none" }],
      { duration: MODAL_MS, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
    );
    opening.current = grow;
    grow.onfinish = () => {
      opening.current = null;
      setReady(true);
      speak(word);
    };
    return () => grow.cancel();
    // Runs once when the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    stop();
    opening.current?.cancel();
    const hex = hexRef.current;
    if (!hex || still()) {
      onClosed();
      return;
    }
    setReady(false);
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: MODAL_MS,
      fill: "forwards",
    });
    const shrink = hex.animate(
      [{ transform: "none" }, { transform: flipFrom(box, from) }],
      {
        duration: MODAL_MS,
        easing: "cubic-bezier(0.4, 0, 0.8, 0.4)",
        fill: "forwards",
      },
    );
    shrink.onfinish = onClosed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stop, onClosed]);

  const fontSize = Math.min(width * 0.16, (width * 0.8) / (word.length * 0.58));

  return (
    <div
      ref={backdropRef}
      data-testid="hive-backdrop"
      className="animate-backdrop fixed inset-0 z-50 bg-[#3d2a0e]/55"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          playClick();
          close();
        }
      }}
    >
      <div
        ref={hexRef}
        data-testid="hive-modal"
        data-word={word}
        data-state={state}
        className="absolute"
        style={{
          ...box,
          transformOrigin: "0 0",
          clipPath: HEX_CLIP,
        }}
      >
        <Hex
          edge={state === "perfected" ? "#b07a0a" : "#d9a11e"}
          fill={state === "perfected" ? "#ffd04d" : "#ffffff"}
        />
        {speaking && (
          <span
            aria-hidden="true"
            data-testid="hive-modal-halo"
            className="animate-halo pointer-events-none absolute rounded-[3rem] bg-[#4aa3df]"
            style={{ left: "24%", top: "16%", width: "52%", height: "66%" }}
          />
        )}
        <button
          type="button"
          data-testid="hive-modal-picture"
          aria-label={word}
          onClick={() => speak(word)}
          className="absolute touch-manipulation"
          style={{ left: "20%", top: "14%", width: "60%", height: "50%" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/pictograms/${word}.png`}
            alt=""
            width={400}
            height={400}
            className="h-full w-full object-contain"
          />
        </button>
        <button
          type="button"
          data-testid="hive-modal-word"
          onClick={() => speak(word)}
          className="absolute flex touch-manipulation items-center justify-center font-black lowercase leading-none text-[color:var(--color-ink)]"
          style={{
            left: "14%",
            top: "64%",
            width: "72%",
            height: "18%",
            fontSize,
          }}
        >
          {word}
        </button>
      </div>
      {ready && (
        <button
          type="button"
          data-testid="hive-modal-close"
          aria-label="close"
          onClick={() => {
            playClick();
            close();
          }}
          className="pressable absolute flex items-center justify-center rounded-full bg-white"
          style={{
            left: closeLeft,
            top: closeTop,
            width: CLOSE_SIZE,
            height: CLOSE_SIZE,
          }}
        >
          <CloseIcon className="h-9 w-9" />
        </button>
      )}
    </div>
  );
}
