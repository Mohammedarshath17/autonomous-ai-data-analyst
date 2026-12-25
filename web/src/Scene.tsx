// Deterministic ridge lines keep the artwork crisp from a phone to a widescreen.
function ridge(seed: number, heights: number[], amplitude: number) {
  const points: string[] = [];
  for (let x = 0; x <= 840; x += 2) {
    const u = (x / 840) * (heights.length - 1),
      i = Math.min(Math.floor(u), heights.length - 2);
    const noise =
      Math.sin(x * 0.45 + seed) * 0.32 +
      Math.sin(x * 0.115 + seed) * 0.6 +
      Math.sin(x * 0.039 + seed) +
      Math.sin(x * 1.72) * 0.18;
    const y =
      heights[i] + (u - i) * (heights[i + 1] - heights[i]) + amplitude * noise;
    points.push(x + " " + y.toFixed(1));
  }
  return "M" + points.join(" L") + " L840 310 L0 310Z";
}
const layers = [
  [
    "#937fc8",
    [
      205, 162, 129, 153, 129, 100, 119, 92, 130, 114, 144, 118, 131, 92, 125,
      75, 106,
    ],
    4,
  ],
  [
    "#665bab",
    [
      197, 185, 165, 129, 150, 126, 140, 90, 112, 140, 154, 165, 124, 134, 115,
      101, 65,
    ],
    5,
  ],
  [
    "#47429a",
    [
      200, 175, 130, 150, 122, 145, 100, 129, 147, 159, 172, 167, 141, 118, 127,
      95, 70,
    ],
    5,
  ],
  [
    "#342e79",
    [
      216, 166, 131, 165, 132, 167, 144, 155, 183, 174, 193, 164, 163, 145, 114,
      102, 121,
    ],
    5,
  ],
  [
    "#222157",
    [
      210, 187, 169, 145, 152, 174, 148, 180, 186, 200, 194, 180, 166, 167, 158,
      136, 100,
    ],
    4,
  ],
  [
    "#151640",
    [
      190, 192, 163, 184, 152, 175, 170, 185, 199, 213, 218, 204, 182, 170, 160,
      136, 111,
    ],
    4,
  ],
] as const;
function Palace() {
  return (
    <g transform="translate(561 100)" fill="#4a3b86">
      <rect x="-106" y="77" width="212" height="6" />
      <rect x="-83" y="72" width="166" height="6" />
      {[-94, 94, -66, 66].map((x, i) => (
        <g
          key={x}
          transform={
            "translate(" +
            x +
            " " +
            (i < 2 ? 7 : 21) +
            ") scale(" +
            (i < 2 ? 1 : 0.79) +
            ")"
          }
        >
          <path d="M-4 72L-2.5 12H2.5L4 72Z M-4 12H4L3 10H-3Z M-3 5Q-4 2 0 0Q4 2 3 5Z" />
          <path
            d="M0 -4V2M-2 5V11M2 5V11M-4 33H4M-5 52H5"
            stroke="#4a3b86"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <path d="M-54 75V40H-40V35H-22V31H22V35H40V40H54V75Z" />
      {[-36, 36].map((x) => (
        <g key={x} transform={"translate(" + x + " 17)"}>
          <path d="M-8 12Q-11 7 0 0Q11 7 8 12Z M-11 12H11L8 15H-8Z" />
          <path
            d="M0 -6V3M-7 15V26M-3 15V26M3 15V26M7 15V26"
            stroke="#4a3b86"
            strokeWidth="2.2"
          />
        </g>
      ))}
      <path d="M-20 31C-33 15 -14 4 0 -6C14 4 33 15 20 31ZM0 -19L2 -4H-2Z" />
      <circle cy="-11" r="2" />
      <path d="M-23 30H23L21 33H-21Z" />
      <path fill="#2b2563" d="M-13 73V56Q-13 48 0 42Q13 48 13 56V73Z" />
      {[-45, -29, 29, 45].map((x) => (
        <path
          key={x}
          transform={"translate(" + x + " 0)"}
          fill="#302967"
          d="M-4 72V63Q-4 60 0 58Q4 60 4 63V72ZM-4 54V48Q-4 45 0 43Q4 45 4 48V54Z"
        />
      ))}
    </g>
  );
}
export function Scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 840 280"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sky" cx="66%" cy="65%" r="65%">
          <stop stopColor="#ffbd83" />
          <stop offset=".21" stopColor="#f79995" />
          <stop offset=".4" stopColor="#9b79de" />
          <stop offset=".68" stopColor="#4641ad" />
          <stop offset="1" stopColor="#191940" />
        </radialGradient>
        <linearGradient id="sun" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff8b6" />
          <stop offset=".53" stopColor="#ffc77e" />
          <stop offset="1" stopColor="#ff9269" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#18183f" />
          <stop offset=".53" stopColor="#18183f" stopOpacity="0" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".68"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <rect width="840" height="280" fill="url(#sky)" />
      {Array.from({ length: 115 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 137.3) % 840}
          cy={(i * i * 129.31) % 143}
          r={i % 7 === 0 ? 1 : 0.55}
          fill="white"
          opacity={0.34 + (i % 6) * 0.11}
        />
      ))}
      <g className="sun">
        {[94, 123, 156, 195].map((r) => (
          <circle
            key={r}
            cx="561"
            cy="124"
            r={r}
            fill="none"
            stroke="#ffdaa6"
            opacity=".31"
            strokeWidth=".8"
          />
        ))}
        <circle cx="561" cy="124" r="76" fill="url(#sun)" />
      </g>
      {[
        [417, 47],
        [681, 73],
        [763, 32],
        [323, 75],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ")"}
          d="M0 -5 Q0 0 4 0 Q0 0 0 5 Q0 0 -4 0 Q0 0 0 -5"
          fill="#fff8d7"
          stroke="#fff8d7"
          strokeWidth=".5"
        />
      ))}
      <g stroke="#ffe5d4" fill="none" opacity=".6" strokeLinecap="round">
        <path d="M395 100h113m-94 -6h27m150 15h105m-34 -7h28M522 134h132M460 116h65" />
        <path d="M720 49l46 -19M354 40l23 -10" strokeWidth=".7" />
      </g>
      {layers.slice(0, 2).map(([fill, heights, amp], i) => (
        <path key={i} d={ridge(i, [...heights], amp)} fill={fill} />
      ))}
      <Palace />
      {layers.slice(2).map(([fill, heights, amp], i) => (
        <path key={i} d={ridge(i + 2, [...heights], amp)} fill={fill} />
      ))}
      <rect
        width="840"
        height="280"
        opacity=".14"
        filter="url(#grain)"
        style={{ mixBlendMode: "soft-light" }}
      />
      <rect width="840" height="280" fill="url(#fade)" />
    </svg>
  );
}
