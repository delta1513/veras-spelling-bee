"use client";

import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

const PIECES = 90;
const COLORS = ["#ffc83d", "#f2a20c", "#35b14a", "#4aa3df", "#ef6f9a", "#ffffff"];

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

function makePieces() {
  return Array.from({ length: PIECES }, (_, i) => ({
    color: COLORS[i % COLORS.length],
    round: i % 3 === 0,
    size: between(10, 18),
    // Sideways and upward reach, as shares of the screen.
    x: between(-55, 55),
    up: between(-55, -10),
    spin: between(-900, 900),
    delay: between(0, 200),
    duration: between(2200, 3400),
  }));
}

/**
 * A single burst of paper from a point on the screen, for a new high score.
 * It covers the page but never takes a touch. It is drawn in the body because
 * the overlay's own animation would otherwise trap a fixed element inside it.
 */
export default function Confetti({ x, y }: { x: number; y: number }) {
  const [pieces] = useState(makePieces);
  return createPortal(
    <div
      data-testid="confetti"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {pieces.map((piece, i) => (
        <span
          key={i}
          className="confetti-drift absolute"
          style={
            {
              left: x,
              top: y,
              "--confetti-x": `${piece.x}vw`,
              "--confetti-up": `${piece.up}vh`,
              "--confetti-spin": `${piece.spin}deg`,
              animationDelay: `${piece.delay}ms`,
              animationDuration: `${piece.duration}ms`,
            } as CSSProperties
          }
        >
          <span
            className="confetti-fall block"
            style={{
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 0.6,
              borderRadius: piece.round ? "50%" : 3,
              background: piece.color,
              animationDelay: "inherit",
              animationDuration: "inherit",
            }}
          />
        </span>
      ))}
    </div>,
    document.body,
  );
}
