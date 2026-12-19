/**
 * Every icon is inline SVG rather than an emoji. The whole interface carries its
 * meaning through these shapes, and emoji glyphs change shape — or fail to a
 * blank box — depending on the device, browser and OS version. Drawing them
 * ourselves means the player sees the same picture everywhere, every time.
 */

import { useId, type CSSProperties } from "react";

type IconProps = { className?: string; style?: CSSProperties };

const HEART_PATH =
  "M12 21s-7.5-4.7-9.4-9A5.3 5.3 0 0 1 12 6.6 5.3 5.3 0 0 1 21.4 12c-1.9 4.3-9.4 9-9.4 9Z";

export function HeartIcon({
  full,
  breaking = false,
  className,
}: IconProps & { full: boolean; breaking?: boolean }) {
  if (breaking) {
    // The heart that was just lost: an empty heart shows through while two
    // halves crack apart, tip away from each other and fall.
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <clipPath id="heart-left">
            <path d="M0 0H12.6L11 6L13 10L11.4 14L12.6 24H0Z" />
          </clipPath>
          <clipPath id="heart-right">
            <path d="M24 0H12.6L11 6L13 10L11.4 14L12.6 24H24Z" />
          </clipPath>
        </defs>
        <path
          d={HEART_PATH}
          fill="#ffffff"
          stroke="#c9c2b8"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {(["left", "right"] as const).map((side) => (
          <g
            key={side}
            clipPath={`url(#heart-${side})`}
            className={`animate-heart-${side}`}
          >
            <path
              d={HEART_PATH}
              fill="#e0393e"
              stroke="#9c1f23"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d={HEART_PATH}
        fill={full ? "#e0393e" : "#ffffff"}
        stroke={full ? "#9c1f23" : "#c9c2b8"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A small four-pointed glint, used for the sparkle on a key the hint greys out. */
export function SparkleIcon({ className, style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path
        d="M12 1 14.6 9.4 23 12 14.6 14.6 12 23 9.4 14.6 1 12 9.4 9.4Z"
        fill="#ffc83d"
        stroke="#f2a20c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The pointer that shows which blank to fill next. */
export function CursorArrowIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 22 3 8h18L12 22Z"
        fill="#f2a20c"
        stroke="#b3760a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HomeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3.5 11 12 3.5 20.5 11"
        fill="none"
        stroke="#2b2118"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.8 11.5V20h12.4v-8.5"
        fill="#ffc83d"
        stroke="#2b2118"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 20v-5h4v5" fill="#ffffff" stroke="#2b2118" strokeWidth="2" />
    </svg>
  );
}

/** Forward triangle: "go on to the next one". */
export function PlayIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 4.5 20 12 7 19.5Z"
        fill="#2b2118"
        stroke="#2b2118"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Circling arrow: "go around again". */
export function RestartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M20 12a8 8 0 1 1-2.6-5.9"
        fill="none"
        stroke="#2b2118"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M19.8 2.6v5.2h-5.2Z"
        fill="#2b2118"
        stroke="#2b2118"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#ffffff" />
      <path
        d="m6.5 12.5 3.8 4 7.2-8.4"
        fill="none"
        stroke="#35b14a"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Red cross: "that one was wrong". */
export function CrossIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#ffffff" />
      <path
        d="m7.8 7.8 8.4 8.4M16.2 7.8l-8.4 8.4"
        fill="none"
        stroke="#d64545"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SadFaceIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="10.5"
        fill="#ffd45e"
        stroke="#c98a12"
        strokeWidth="1.2"
      />
      <circle cx="8.6" cy="9.8" r="1.4" fill="#2b2118" />
      <circle cx="15.4" cy="9.8" r="1.4" fill="#2b2118" />
      <path
        d="M7.8 17.2a5.2 5.2 0 0 1 8.4 0"
        fill="none"
        stroke="#2b2118"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* A tear, so the feeling reads even at a glance. */}
      <path d="M8.6 12.4c1.5 2 1.5 3.6 0 3.6s-1.5-1.6 0-3.6Z" fill="#4aa3df" />
    </svg>
  );
}

export function TrophyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 3h10v5.5a5 5 0 0 1-10 0Z"
        fill="#ffd45e"
        stroke="#9c6b08"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7 4.5H4.2v1.8A3.4 3.4 0 0 0 7.4 9.7M17 4.5h2.8v1.8a3.4 3.4 0 0 1-3.2 3.4"
        fill="none"
        stroke="#9c6b08"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 13.5V17m-3.5 4h7l-1-4h-5Z"
        fill="#ffd45e"
        stroke="#9c6b08"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Speaker: "say the letter". The sound waves pulse while it is talking. */
export function SpeakerIcon({
  speaking,
  className,
}: IconProps & { speaking: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 9.2h3.6L11.5 5v14l-4.9-4.2H3Z"
        fill="#4aa3df"
        stroke="#1f6fa3"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.6 9.4a3.6 3.6 0 0 1 0 5.2"
        fill="none"
        stroke="#1f6fa3"
        strokeWidth="1.9"
        strokeLinecap="round"
        className={speaking ? "animate-wave" : undefined}
      />
      <path
        d="M17.2 6.8a7.3 7.3 0 0 1 0 10.4"
        fill="none"
        stroke="#1f6fa3"
        strokeWidth="1.9"
        strokeLinecap="round"
        className={
          speaking ? "animate-wave [animation-delay:0.25s]" : undefined
        }
      />
      <path
        d="M19.8 4.2a11 11 0 0 1 0 15.6"
        fill="none"
        stroke="#1f6fa3"
        strokeWidth="1.9"
        strokeLinecap="round"
        className={speaking ? "animate-wave [animation-delay:0.5s]" : undefined}
      />
    </svg>
  );
}

/** Lightbulb: "help me". Greys out once the hints are spent. */
export function LightbulbIcon({
  lit,
  className,
}: IconProps & { lit: boolean }) {
  const stroke = lit ? "#9c6b08" : "#a39b90";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.7.6 1.1 1.3 1.1 2.2v.5h5.4v-.5c0-.9.4-1.6 1.1-2.2A6.5 6.5 0 0 0 12 2.5Z"
        fill={lit ? "#ffd45e" : "#d9d3ca"}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.6 19.2h4.8M10.4 21.4h3.2"
        fill="none"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {lit && (
        <path
          d="M12 .4v1M3.6 3.4l.7.7M20.4 3.4l-.7.7M1.4 10h1M21.6 10h1"
          fill="none"
          stroke="#f2a20c"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/** A chunky five-point star. Earned is gold with a highlight; unearned is flat pale grey. */
export function StarIcon({
  earned,
  className,
}: IconProps & { earned: boolean }) {
  const d =
    "M12 2.6l2.9 6 6.5.8-4.8 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.8-4.5 6.5-.8Z";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {earned ? (
        <>
          <path d={d} fill="#ffc83d" stroke="#b07a0a" strokeWidth="1.6" strokeLinejoin="round" />
          <path
            d="M9.4 8.6l1.6-3.2"
            fill="none"
            stroke="#fff3c4"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      ) : (
        <path d={d} fill="#ebe7df" stroke="#c9c3b6" strokeWidth="1.6" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/**
 * A honey jar in the hand-drawn scrapbook style: wobbly charcoal outline, glass
 * body, honey that rises with `fill` (0 = empty glass, 1 = full), a honey-yellow
 * lid and a drip over the lid edge. A little honey always shows once `fill > 0`.
 */
export function HoneyJarIcon({
  fill,
  className,
}: IconProps & { fill: number }) {
  const id = useId();
  const clip = `${id}-jar`;
  const scrawl = `${id}-scrawl`;
  const INK = "#46464e";
  const f = Math.min(1, Math.max(0, fill));
  const level = 92 - 56 * (f > 0 ? Math.max(f, 0.17) : 0);
  const body =
    "M28 27C23 31 14 34 14 46L13 80C13 88 18 92 26 92L75 91C83 91 87 87 87 79L86 46C86 34 77 31 72 27Z";
  const wave = `M0 ${level + 2.5}Q12 ${level - 2.5} 25 ${level + 2.5}T50 ${level + 2.5}T75 ${level + 2.5}T100 ${level + 2.5}`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <filter id={scrawl} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="turbulence" baseFrequency="0.05" numOctaves="2" seed="9" />
          <feDisplacementMap in="SourceGraphic" scale="3" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
      </defs>
      <g
        filter={`url(#${scrawl})`}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Glass */}
        <path d={body} fill="#fffaf0" />
        {/* Honey */}
        {f > 0 && (
          <g clipPath={`url(#${clip})`}>
            <path d={`${wave}V100H0Z`} fill="#f2a20c" />
            <path d={wave} fill="none" stroke="#ffd966" strokeWidth="3.5" />
          </g>
        )}
        {/* Glass shine scribble */}
        <path d="M23 50Q21 60 23 72" fill="none" stroke="#fff" strokeWidth="5" opacity="0.9" />
        <path d="M23 78v2" fill="none" stroke="#fff" strokeWidth="5" opacity="0.9" />
        <path d={body} fill="none" stroke={INK} strokeWidth="4.5" />
        {/* Lid */}
        <path
          d="M22 24C22 18 22 12 28 11L70 10C76 10 78 13 78 18L79 24C79 28 76 30 71 30L28 29C24 29 22 28 22 24Z"
          fill="#ffc83d"
          stroke={INK}
          strokeWidth="4.5"
        />
        <path d="M32 16v8M42 15v9M52 15v9M62 15v8" fill="none" stroke="#f2a20c" strokeWidth="3" />
        {/* Drip over the lid edge */}
        <path
          d="M60 29V42C59 53 77 53 76 42V29"
          fill="#f2a20c"
          stroke={INK}
          strokeWidth="4"
        />
        <path d="M65 34v9" fill="none" stroke="#ffd966" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

/** A bold white plus: "something new". */
export function PlusIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="#ffffff"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Dark cross: "close". */
export function CloseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="m6 6 12 12M18 6 6 18"
        fill="none"
        stroke="#2b2118"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
