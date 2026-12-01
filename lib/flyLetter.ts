/** How long a letter takes to fly from its key to its tile. */
export const FLIGHT_MS = 350;

/** True when the player has asked the system for less motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Fly a copy of a letter from one rectangle to another. The copy is a fixed
 * "ghost" so several can be in the air at once. Resolves the callback when it
 * lands. Returns false (and does nothing) if flying is not possible, so the
 * caller can skip any "in flight" bookkeeping.
 */
export function flyLetter(
  letter: string,
  from: DOMRect,
  to: DOMRect,
  tileStyle: CSSStyleDeclaration,
  onLand: () => void,
): boolean {
  if (prefersReducedMotion()) return false;
  if (typeof Element === "undefined" || !("animate" in Element.prototype)) {
    return false;
  }

  const ghost = document.createElement("div");
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = letter;
  Object.assign(ghost.style, {
    position: "fixed",
    zIndex: "60",
    pointerEvents: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textTransform: "uppercase",
    fontFamily: tileStyle.fontFamily,
    fontWeight: "900",
    color: "#ffffff",
    overflow: "hidden",
  });
  document.body.appendChild(ghost);

  const frame = (rect: DOMRect, fontSize: string, bg: string, radius: string) => ({
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    fontSize,
    backgroundColor: bg,
    borderRadius: radius,
  });

  const animation = ghost.animate(
    [
      frame(from, `${Math.round(from.height * 0.45)}px`, "#35b14a", "12px"),
      frame(to, tileStyle.fontSize, "#35b14a", tileStyle.borderRadius),
    ],
    { duration: FLIGHT_MS, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "forwards" },
  );

  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    ghost.remove();
    onLand();
  };
  animation.onfinish = land;
  animation.oncancel = land;
  // Belt and braces: a throttled background tab must never strand a tile.
  window.setTimeout(land, FLIGHT_MS + 200);
  return true;
}
