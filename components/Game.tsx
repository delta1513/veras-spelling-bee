"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { flyLetter } from "@/lib/flyLetter";
import { isNewBest, loadGames, saveGame } from "@/lib/history";
import { recordWord } from "@/lib/hive";
import {
  playClick,
  playCorrect,
  playJingle,
  playSparkle,
  playWomp,
  playWrong,
  unlockAudio,
} from "@/lib/sounds";
import { useSpeakLetter } from "@/lib/speech";
import type { Difficulty, Slot } from "@/lib/types";
import {
  DIFFICULTIES,
  buildSlots,
  cursorIndex,
  isWordComplete,
  roundWords,
} from "@/lib/words";
import FailOverlay from "./FailOverlay";
import Keyboard, { type PressResult } from "./Keyboard";
import ProgressTrail from "./ProgressTrail";
import RoundComplete from "./RoundComplete";
import SuccessOverlay from "./SuccessOverlay";
import WordDisplay from "./WordDisplay";
import { HeartIcon, HomeIcon, LightbulbIcon, SpeakerIcon } from "./icons";

/** How many times the lightbulb can be tapped for each word. */
const MAX_HINTS = 3;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

/**
 * "celebrating" is the pause after the last letter, while the finished word
 * ripples green. "failing" is the pause after the last life, while the red key
 * and the breaking heart stay on screen. Both hand over to an overlay.
 */
type Phase =
  | "playing"
  | "celebrating"
  | "wordComplete"
  | "roundComplete"
  | "failing"
  | "gameOver";

/** From the last tap to the success overlay: lets her see the finished word. */
export const CELEBRATE_MS = 1500;
/** From the fatal wrong tap to the fail overlay. */
export const FAIL_DELAY_MS = 900;

interface State {
  /** Identifies this game in the saved history. */
  gameId: string;
  startedAt: number;
  /** This round's words, in the order they will be played. */
  words: string[];
  wordIndex: number;
  slots: Slot[];
  wrongLetters: string[];
  /** Keys the lightbulb has greyed out for this word. */
  hintedLetters: string[];
  /** The keys the latest hint greyed, in the order they fade out. */
  hintBatch: string[];
  hintsUsed: number;
  lives: number;
  phase: Phase;
  /** Running totals for the score table shown when the round is won. */
  score: number;
  totalHints: number;
  totalWrong: number;
  wordsDone: number;
}

/**
 * `?seed=<number>` fixes the word order so a round can be replayed exactly.
 * The end-to-end tests rely on it; ordinary play leaves it off and gets a
 * genuinely random order.
 */
function seedFromUrl(): number | undefined {
  if (typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return undefined;
  const seed = Number(raw);
  return Number.isFinite(seed) ? seed : undefined;
}

function startRound(difficulty: Difficulty): State {
  const config = DIFFICULTIES[difficulty];
  const words = roundWords(difficulty, seedFromUrl());
  const startedAt = Date.now();
  return {
    // Not crypto.randomUUID: that is missing on plain http and older iPads.
    gameId: `${startedAt}-${Math.random().toString(36).slice(2, 8)}`,
    startedAt,
    words,
    wordIndex: 0,
    slots: buildSlots(words[0], difficulty),
    wrongLetters: [],
    hintedLetters: [],
    hintBatch: [],
    hintsUsed: 0,
    lives: config.lives,
    phase: "playing",
    score: 0,
    totalHints: 0,
    totalWrong: 0,
    wordsDone: 0,
  };
}

export default function Game({
  difficulty,
  onHome,
}: {
  difficulty: Difficulty;
  onHome: () => void;
}) {
  const config = DIFFICULTIES[difficulty];
  const [state, setState] = useState<State>(() => startRound(difficulty));
  const [shake, setShake] = useState(false);
  // Tiles whose letter is still flying in from its key.
  const [flying, setFlying] = useState<ReadonlySet<number>>(new Set());
  // The heart that was just lost, while it cracks and falls.
  const [breakingHeart, setBreakingHeart] = useState<number | null>(null);

  // iOS only lets audio start from inside a touch, so wake it on the first one.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // Each pause hands over to its overlay after a fixed time. Leaving the phase
  // (restart, home, unmount) clears the timer.
  useEffect(() => {
    if (state.phase !== "celebrating" && state.phase !== "failing") return;
    const celebrating = state.phase === "celebrating";
    if (celebrating) playJingle();
    const timer = window.setTimeout(
      () => {
        setState((previous) =>
          previous.phase === state.phase
            ? { ...previous, phase: celebrating ? "wordComplete" : "gameOver" }
            : previous,
        );
      },
      celebrating ? CELEBRATE_MS : FAIL_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [state.phase]);

  // Save each finished word to the honey jar, once, as it is completed.
  // A word with no wrong letter is "perfect" and turns gold in the hive.
  const celebratingWord =
    state.phase === "celebrating" ? state.words[state.wordIndex] : null;
  const perfect = state.wrongLetters.length === 0;
  useEffect(() => {
    if (celebratingWord) recordWord(celebratingWord, perfect);
    // Only the moment the word is finished counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebratingWord]);

  // Save the game to the history from its first tap, and again as it moves on,
  // so a game she walks away from is kept too. The last word finishes the game,
  // even if she never taps through to the trophy.
  const { gameId, startedAt, score, totalHints, totalWrong, wordsDone } = state;
  const wordsTotal = state.words.length;
  const maxScore = wordsTotal * (config.lives + MAX_HINTS);
  const outcome =
    wordsDone === wordsTotal ? "won" : state.lives <= 0 ? "lost" : "unfinished";
  const touched =
    wordsDone + totalHints + totalWrong > 0 ||
    state.slots.some((slot) => slot.blank && slot.filled);
  useEffect(() => {
    if (!touched) return;
    saveGame({
      id: gameId,
      difficulty,
      startedAt,
      endedAt: Date.now(),
      outcome,
      score,
      maxScore,
      hints: totalHints,
      wrong: totalWrong,
      wordsDone,
      wordsTotal,
    });
  }, [
    touched,
    gameId,
    difficulty,
    startedAt,
    outcome,
    score,
    maxScore,
    totalHints,
    totalWrong,
    wordsDone,
    wordsTotal,
  ]);

  const roundComplete = state.phase === "roundComplete";
  const newBest = useMemo(
    () =>
      roundComplete &&
      isNewBest(loadGames(), { id: gameId, difficulty, score, maxScore }),
    [roundComplete, gameId, difficulty, score, maxScore],
  );

  // The sad trombone plays as the fail overlay appears.
  useEffect(() => {
    if (state.phase === "gameOver") playWomp();
  }, [state.phase]);

  const word = state.words[state.wordIndex];
  const greyedKeys = useMemo(
    () => new Set([...state.wrongLetters, ...state.hintedLetters]),
    [state.wrongLetters, state.hintedLetters],
  );
  const hintsLeft = MAX_HINTS - state.hintsUsed;
  const { supported: canSpeak, speaking, speak, stop } = useSpeakLetter();
  const cursor = cursorIndex(state.slots);

  // Stop talking once the letter she was told about is no longer the one needed.
  useEffect(() => stop, [state.wordIndex, cursor, state.phase, stop]);

  // Which tile is talking. Only meaningful while the speech hook says so.
  const [talkingTile, setTalkingTile] = useState<number | null>(null);
  const speakingIndex = speaking ? talkingTile : null;

  /**
   * A tile that shows a letter says its own letter. A blank (or the speaker
   * button, which passes the arrowed blank) says the needed letter instead.
   */
  const speakTile = useCallback(
    (index: number) => {
      if (!canSpeak || state.phase !== "playing") return;
      const slot = state.slots[index];
      if (!slot) return;
      const looksBlank = slot.blank && (!slot.filled || flying.has(index));
      const target = looksBlank ? cursor : index;
      if (target < 0) return;
      setTalkingTile(target);
      speak(state.slots[target].letter);
    },
    [canSpeak, state.phase, state.slots, flying, cursor, speak],
  );

  const handleSpeak = useCallback(() => speakTile(cursor), [speakTile, cursor]);

  const handlePress = useCallback(
    (letter: string, keyRect: DOMRect): PressResult => {
      const current = cursorIndex(state.slots);
      const live =
        state.phase === "playing" &&
        current !== -1 &&
        !greyedKeys.has(letter);
      const wrong = live && state.slots[current].letter !== letter;
      const right = live && !wrong;
      const step = state.slots.filter((slot) => slot.blank && slot.filled)
        .length;

      setState((previous) => {
        if (previous.phase !== "playing") return previous;

        const cursor = cursorIndex(previous.slots);
        if (cursor === -1) return previous;

        if (previous.slots[cursor].letter === letter) {
          const slots = previous.slots.map((slot, index) =>
            index === cursor ? { ...slot, filled: true } : slot,
          );
          if (!isWordComplete(slots)) return { ...previous, slots };
          // A word is worth the lives still held plus the hints still unused,
          // so finishing on the last life with every hint spent earns 1 point.
          return {
            ...previous,
            slots,
            phase: "celebrating",
            wordsDone: previous.wordsDone + 1,
            score:
              previous.score + previous.lives + MAX_HINTS - previous.hintsUsed,
          };
        }

        if (previous.wrongLetters.includes(letter)) return previous;

        const lives = previous.lives - 1;
        return {
          ...previous,
          wrongLetters: [...previous.wrongLetters, letter],
          lives,
          totalWrong: previous.totalWrong + 1,
          phase: lives <= 0 ? "failing" : "playing",
        };
      });

      if (wrong) {
        setShake(true);
        window.setTimeout(() => setShake(false), 350);
        setBreakingHeart(state.lives - 1);
        window.setTimeout(() => setBreakingHeart(null), 650);
        playWrong();
        return "wrong";
      }

      if (right) {
        playCorrect(step);
        const tile = document.querySelector<HTMLElement>(
          `[data-testid="tile-${current}"]`,
        );
        if (tile) {
          const landed = () =>
            setFlying((previous) => {
              const next = new Set(previous);
              next.delete(current);
              return next;
            });
          const started = flyLetter(
            letter,
            keyRect,
            tile.getBoundingClientRect(),
            window.getComputedStyle(tile),
            landed,
          );
          if (started) {
            setFlying((previous) => new Set(previous).add(current));
          }
        }
        return "right";
      }
      return undefined;
    },
    [state, greyedKeys],
  );

  const handleHint = useCallback(() => {
    if (state.phase === "playing" && state.hintsUsed < MAX_HINTS) {
      playSparkle();
    }
    setState((previous) => {
      if (previous.phase !== "playing" || previous.hintsUsed >= MAX_HINTS) {
        return previous;
      }

      const taken = new Set([
        ...previous.wrongLetters,
        ...previous.hintedLetters,
      ]);
      const available = [...ALPHABET].filter((letter) => !taken.has(letter));
      // Never grey a letter the word still needs, or the hint could trap her.
      const needed = new Set(
        previous.slots
          .filter((slot) => slot.blank && !slot.filled)
          .map((slot) => slot.letter),
      );
      const candidates = available.filter((letter) => !needed.has(letter));

      // Fisher-Yates, then take half of the keys that are still live.
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      const greyed = candidates.slice(0, Math.ceil(available.length / 2));

      return {
        ...previous,
        hintedLetters: [...previous.hintedLetters, ...greyed],
        hintBatch: greyed,
        hintsUsed: previous.hintsUsed + 1,
        totalHints: previous.totalHints + 1,
      };
    });
  }, [state.phase, state.hintsUsed]);

  const handleNext = useCallback(() => {
    setState((previous) => {
      const nextIndex = previous.wordIndex + 1;
      if (nextIndex >= previous.words.length) {
        return { ...previous, phase: "roundComplete" };
      }
      return {
        ...previous,
        wordIndex: nextIndex,
        slots: buildSlots(previous.words[nextIndex], difficulty),
        wrongLetters: [],
        hintedLetters: [],
        hintBatch: [],
        hintsUsed: 0,
        // Easy and medium hand back a full set of lives for every new word;
        // hard and expert spend one pool across the whole round.
        lives: config.livesScope === "word" ? config.lives : previous.lives,
        phase: "playing",
      };
    });
  }, [config, difficulty]);

  const handleRestart = useCallback(() => {
    setState(startRound(difficulty));
  }, [difficulty]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-3 py-3 roomy:max-w-3xl roomy:gap-4 roomy:px-6 spacious:max-w-5xl spacious:gap-2 spacious:py-2">
      <header className="flex items-center justify-between">
        <button
          type="button"
          data-testid="btn-home"
          aria-label="home"
          onClick={() => {
            playClick();
            onHome();
          }}
          className="flex h-12 w-12 items-center justify-center pressable rounded-full bg-white roomy:h-16 roomy:w-16"
        >
          <HomeIcon className="h-7 w-7 roomy:h-10 roomy:w-10" />
        </button>

        <div
          className="flex gap-1 roomy:gap-2"
          data-testid="lives"
          data-lives={state.lives}
        >
          {Array.from({ length: config.lives }, (_, index) => (
            <HeartIcon
              key={index}
              full={index < state.lives}
              breaking={index === breakingHeart}
              className="h-8 w-8 roomy:h-11 roomy:w-11"
            />
          ))}
        </div>
      </header>

      <ProgressTrail total={state.words.length} current={state.wordIndex} />

      {/* Picture and word stay centred in whatever space the keyboard leaves. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        {/* Pictograms have mixed backgrounds, so each sits on its own white card.
            Landscape keeps the picture a little smaller than portrait: there is
            plenty of width there but much less height to share with the keyboard. */}
        {/* Picture stays centred; the hint and speaker sit in the free space on
            its left, where Vera's left thumb reaches most easily. */}
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={word}
            src={`/pictograms/${word}.png`}
            alt={word}
            width={220}
            height={220}
            data-testid="word-image"
            className="col-start-2 row-start-1 h-48 w-48 rounded-[2rem] border-[5px] border-[color:var(--color-honey)] bg-white object-contain p-2 shadow-[0_8px_20px_rgb(180_120_0/0.25)] roomy:h-60 roomy:w-60 spacious:h-44 spacious:w-44"
          />
          {/* Hint on top, speaker underneath: both in reach of one thumb. */}
          <div className="col-start-1 row-start-1 flex flex-col items-end justify-center gap-3 pr-3 roomy:gap-4 roomy:pr-6">
            <button
              type="button"
              data-testid="btn-hint"
              data-hints-left={hintsLeft}
              aria-label="hint"
              disabled={hintsLeft <= 0 || state.phase !== "playing"}
              onClick={handleHint}
              className="flex h-24 w-16 flex-col items-center justify-center gap-1.5 pressable rounded-full bg-white disabled:border-b-0 disabled:opacity-60 roomy:h-36 roomy:w-24 spacious:h-28"
            >
              <LightbulbIcon
                lit={hintsLeft > 0}
                className="h-10 w-10 roomy:h-16 roomy:w-16"
              />
              <span className="flex gap-1" aria-hidden="true">
                {Array.from({ length: MAX_HINTS }, (_, index) => (
                  <span
                    key={index}
                    className={`h-2 w-2 rounded-full roomy:h-3 roomy:w-3 ${
                      index < hintsLeft
                        ? "bg-[color:var(--color-honey-deep)]"
                        : "bg-black/15"
                    }`}
                  />
                ))}
              </span>
            </button>
            <button
              type="button"
              data-testid="btn-speak"
              data-speaking={speakingIndex === cursor ? "true" : "false"}
              aria-label="say letter"
              disabled={!canSpeak || state.phase !== "playing"}
              onClick={handleSpeak}
              className={`flex h-20 w-16 items-center justify-center pressable rounded-full bg-white disabled:border-b-0 disabled:opacity-60 roomy:h-28 roomy:w-24 spacious:h-24 ${
                speakingIndex === cursor
                  ? "animate-talk scale-110 ring-4 ring-[#4aa3df] transition-transform"
                  : "transition-transform"
              }`}
            >
              <SpeakerIcon
                speaking={speakingIndex === cursor}
                className="h-10 w-10 roomy:h-16 roomy:w-16"
              />
            </button>
          </div>
        </div>

        <WordDisplay
          slots={state.slots}
          shake={shake && (state.phase === "playing" || state.phase === "failing")}
          celebrating={state.phase === "celebrating"}
          speakingIndex={speakingIndex}
          onTileTap={speakTile}
          flying={flying}
        />
      </div>

      <Keyboard
        disabled={greyedKeys}
        onPress={handlePress}
        locked={state.phase !== "playing"}
        hintBatch={state.hintBatch}
      />

      {state.phase === "wordComplete" && (
        <SuccessOverlay word={word} onNext={handleNext} />
      )}
      {state.phase === "gameOver" && (
        <FailOverlay word={word} slots={state.slots} onRestart={handleRestart} onHome={onHome} />
      )}
      {roundComplete && (
        <RoundComplete
          difficulty={difficulty}
          stats={{
            hints: state.totalHints,
            wrong: state.totalWrong,
            right: state.wordsDone,
            score: state.score,
            maxScore,
          }}
          newBest={newBest}
          onReplay={handleRestart}
          onHome={onHome}
        />
      )}
    </main>
  );
}
