import { useId, type CSSProperties } from "react";

/**
 * Progress through the round: a row of honeycomb cells, one per word, with the
 * bee sitting on the cell for the current word. Done cells are filled with
 * honey. Decorative only: there is no text, and screen readers skip it.
 */

// Pointy-top hexagon in a 100 x 115 box.
const HEX = "50,2 97,28 97,87 50,113 3,87 3,28";

export default function ProgressTrail({
  total,
  current,
}: {
  total: number;
  current: number;
}) {
  const uid = useId();
  const clipId = `${uid}-clip`;
  const honeyId = `${uid}-honey`;

  return (
    <div
      className="trail"
      style={{ "--i": Math.min(current, total - 1) } as CSSProperties}
      data-testid="progress"
      data-progress={current}
      aria-hidden="true"
    >
      <svg width="0" height="0" className="absolute">
        <defs>
          <clipPath id={clipId}>
            <polygon points={HEX} />
          </clipPath>
          <linearGradient id={honeyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd966" />
            <stop offset="1" stopColor="#f2a20c" />
          </linearGradient>
        </defs>
      </svg>

      <div className="trail-cells">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pictograms/bee.png"
          alt=""
          className="trail-bee"
          data-testid="progress-bee"
          draggable={false}
        />
        {Array.from({ length: total }, (_, index) => {
          const done = index < current;
          const isCurrent = index === current;
          return (
            <span
              key={index}
              data-testid={`progress-dot-${index}`}
              data-done={done ? "true" : "false"}
              className={`trail-cell ${isCurrent ? "trail-cell-current" : ""}`}
            >
              <svg
                viewBox="0 0 100 115"
                className="h-full w-full overflow-visible"
              >
                <polygon
                  points={HEX}
                  fill={isCurrent ? "#fff0c2" : "#fff3d1"}
                  stroke={isCurrent ? "#f2a20c" : "#e6d2a0"}
                  strokeWidth={isCurrent ? 7 : 5}
                  strokeLinejoin="round"
                />
                {done && (
                  <>
                    <g clipPath={`url(#${clipId})`}>
                      <rect
                        className="trail-pour"
                        x="0"
                        y="0"
                        width="100"
                        height="115"
                        fill={`url(#${honeyId})`}
                      />
                      <ellipse
                        cx="36"
                        cy="38"
                        rx="14"
                        ry="8"
                        fill="#fff"
                        opacity="0.55"
                        transform="rotate(-30 36 38)"
                      />
                    </g>
                    <polygon
                      points={HEX}
                      fill="none"
                      stroke="#d9a11e"
                      strokeWidth="6"
                      strokeLinejoin="round"
                    />
                  </>
                )}
              </svg>
            </span>
          );
        })}
      </div>
    </div>
  );
}
