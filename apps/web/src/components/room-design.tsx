import { type ReactNode, useId } from "react";
import {
  type Block,
  FLOOR_DEPTH,
  FLOOR_WIDTH,
  layoutRoom,
  paintOrder,
  type RoomStyle,
} from "#/lib/room-layout";

// A room as an isometric brick build of a Star Wars set: a studded baseplate,
// two walls with a viewport and a screen, and the furniture from its capacity.
// Booths are a freighter cockpit, boardrooms an Imperial briefing table and
// theatres the Rebel hangar briefing. All original vector art.

export const SET_NAMES: Record<RoomStyle, string> = {
  boardroom: "Imperial briefing table",
  booth: "freighter cockpit",
  theatre: "Rebel hangar briefing",
};

const WALL_HEIGHT = 4;
const BACKREST = 0.2;

/** Face colours: top, right, left. */
type Faces = [string, string, string];
type Cuboid = Pick<Block, "d" | "h" | "w" | "x" | "y">;

interface SceneProps {
  blocks: readonly Block[];
  id: string;
}

const point = (x: number, y: number, z = 0): [number, number] => [
  (x - y) * 13 + 127,
  (x + y) * 7.5 - z * 15 + 72,
];

const project = (x: number, y: number, z = 0) => point(x, y, z).join(",");

const polygon = (...points: [number, number, number][]) =>
  points.map(([x, y, z]) => project(x, y, z)).join(" ");

// Plane transforms, so wall and floor details draw in that plane's own units:
// the back wall (y = 0) in (x, z), the left wall (x = 0) in (y, z), and the
// floor at height z in (x, y).
const BACK_WALL = "matrix(13 7.5 0 -15 127 72)";
const LEFT_WALL = "matrix(-13 7.5 0 -15 127 72)";
const floorAt = (z = 0) => `matrix(13 7.5 -13 7.5 127 ${72 - z * 15})`;

// Strokes inside a plane transform keep their screen width.
const THIN = "non-scaling-stroke";

const LIGHTS = ["#5dd5ff", "#ffc13b", "#ff4d3d", "#5df28a"];

const grid = (columns: number, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    colour: LIGHTS[(index * 7) % LIGHTS.length],
    column: index % columns,
    key: `light-${index}`,
    row: Math.floor(index / columns),
  }));

const CONSOLE_LIGHTS = grid(8, 16);
const PANEL_LIGHTS = grid(6, 18);

const STUDS = Array.from({ length: FLOOR_WIDTH * FLOOR_DEPTH }, (_, index) => ({
  key: `stud-${index}`,
  x: (index % FLOOR_WIDTH) + 0.5,
  y: Math.floor(index / FLOOR_WIDTH) + 0.5,
}));

// Hyperspace: streaks fanning out from the middle of the cockpit viewport.
const STREAKS = Array.from({ length: 46 }, (_, index) => {
  const angle = (index / 46) * Math.PI * 2 + (index % 3) * 0.05;
  const from = 0.25 + ((index * 37) % 10) / 25;
  const to = from + 1.4 + ((index * 13) % 7) / 4;
  const at = (radius: number) => ({
    u: (6 + Math.cos(angle) * radius).toFixed(2),
    v: (2.2 + Math.sin(angle) * radius * 0.55).toFixed(2),
  });
  return { from: at(from), key: `streak-${index}`, to: at(to) };
});

const STARS = Array.from({ length: 40 }, (_, index) => ({
  key: `star-${index}`,
  r: index % 5 ? 0.025 : 0.05,
  u: 2.6 + ((index * 53) % 37) / 10,
  v: 1.1 + ((index * 29) % 21) / 10,
}));

function Box({ block, colours }: { block: Cuboid; colours: Faces }) {
  const { d, h, w, x, y } = block;
  const [top, right, left] = colours;
  return (
    <g>
      <polygon
        fill={right}
        points={polygon(
          [x + w, y, 0],
          [x + w, y + d, 0],
          [x + w, y + d, h],
          [x + w, y, h]
        )}
      />
      <polygon
        fill={left}
        points={polygon(
          [x, y + d, 0],
          [x + w, y + d, 0],
          [x + w, y + d, h],
          [x, y + d, h]
        )}
      />
      <polygon
        fill={top}
        points={polygon(
          [x, y, h],
          [x + w, y, h],
          [x + w, y + d, h],
          [x, y + d, h]
        )}
      />
    </g>
  );
}

function Shadow({ block }: { block: Cuboid }) {
  return (
    <rect
      fill="#000"
      height={block.d + 0.1}
      opacity="0.22"
      rx="0.15"
      transform={floorAt()}
      width={block.w + 0.1}
      x={block.x + 0.12}
      y={block.y + 0.12}
    />
  );
}

const backrest = (block: Block, h: number): Cuboid => {
  const { d, w, x, y } = block;
  switch (block.facing) {
    case "+x":
      return { d, h, w: BACKREST, x, y };
    case "-x":
      return { d, h, w: BACKREST, x: x + w - BACKREST, y };
    case "-y":
      return { d: BACKREST, h, w, x, y: y + d - BACKREST };
    default:
      return { d: BACKREST, h, w, x, y };
  }
};

/** A seat with a backrest on the side it faces away from. */
function Chair({
  back,
  block,
  colours,
}: {
  back: number;
  block: Block;
  colours: Faces;
}) {
  const rest = backrest(block, back);
  const restBehind = rest.x + rest.y <= block.x + block.y;
  return (
    <g>
      {restBehind ? <Box block={rest} colours={colours} /> : null}
      <Box block={block} colours={colours} />
      {restBehind ? null : <Box block={rest} colours={colours} />}
    </g>
  );
}

function Defs({
  back,
  id,
  left,
}: {
  back: [string, string];
  id: string;
  left: [string, string];
}) {
  return (
    <defs>
      <filter height="200%" id={`${id}-glow`} width="200%" x="-50%" y="-50%">
        <feGaussianBlur result="blur" stdDeviation="1.6" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id={`${id}-left`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={left[0]} />
        <stop offset="1" stopColor={left[1]} />
      </linearGradient>
      <linearGradient id={`${id}-back`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={back[0]} />
        <stop offset="1" stopColor={back[1]} />
      </linearGradient>
    </defs>
  );
}

function Baseplate({ plate, stud }: { plate: Faces; stud: string }) {
  const [top, right, left] = plate;
  return (
    <g>
      <polygon
        fill={right}
        points={polygon(
          [FLOOR_WIDTH, 0, 0],
          [FLOOR_WIDTH, FLOOR_DEPTH, 0],
          [FLOOR_WIDTH, FLOOR_DEPTH, -0.4],
          [FLOOR_WIDTH, 0, -0.4]
        )}
      />
      <polygon
        fill={left}
        points={polygon(
          [0, FLOOR_DEPTH, 0],
          [FLOOR_WIDTH, FLOOR_DEPTH, 0],
          [FLOOR_WIDTH, FLOOR_DEPTH, -0.4],
          [0, FLOOR_DEPTH, -0.4]
        )}
      />
      <polygon
        fill={top}
        points={polygon(
          [0, 0, 0],
          [FLOOR_WIDTH, 0, 0],
          [FLOOR_WIDTH, FLOOR_DEPTH, 0],
          [0, FLOOR_DEPTH, 0]
        )}
      />
      <g fill={stud} transform={floorAt()}>
        {STUDS.map((s) => (
          <circle cx={s.x} cy={s.y} key={s.key} r="0.28" />
        ))}
      </g>
    </g>
  );
}

/** The two walls, filled with the scene's gradients, and a cap along the top. */
function Walls({ cap, id }: { cap: string; id: string }) {
  return (
    <g>
      <polygon
        fill={`url(#${id}-left)`}
        points={polygon(
          [0, 0, 0],
          [0, FLOOR_DEPTH, 0],
          [0, FLOOR_DEPTH, WALL_HEIGHT],
          [0, 0, WALL_HEIGHT]
        )}
      />
      <polygon
        fill={`url(#${id}-back)`}
        points={polygon(
          [0, 0, 0],
          [FLOOR_WIDTH, 0, 0],
          [FLOOR_WIDTH, 0, WALL_HEIGHT],
          [0, 0, WALL_HEIGHT]
        )}
      />
      <polygon
        fill={cap}
        points={polygon(
          [0, 0, WALL_HEIGHT],
          [FLOOR_WIDTH, 0, WALL_HEIGHT],
          [FLOOR_WIDTH, -0.3, WALL_HEIGHT],
          [-0.3, -0.3, WALL_HEIGHT],
          [-0.3, FLOOR_DEPTH, WALL_HEIGHT],
          [0, FLOOR_DEPTH, WALL_HEIGHT]
        )}
      />
    </g>
  );
}

/** Every block's shadow first, then the blocks back to front. */
interface PieceProps {
  block: Block;
  glow: string;
}

function Furniture({
  blocks,
  glow,
  Piece,
}: {
  blocks: readonly Block[];
  glow: string;
  Piece: (props: PieceProps) => ReactNode;
}) {
  const ordered = paintOrder(blocks);
  return (
    <g>
      {ordered.map((block) => (
        <Shadow block={block} key={`shadow-${block.x}-${block.y}`} />
      ))}
      {ordered.map((block) => (
        <Piece
          block={block}
          glow={glow}
          key={`${block.kind}-${block.x}-${block.y}`}
        />
      ))}
    </g>
  );
}

// ---------- Booth: freighter cockpit ----------

const VIEWPORT = "M2 0.9 L10 0.9 L9.2 3.5 Q6 3.95 2.8 3.5 Z";

function CockpitPiece({ block, glow }: PieceProps) {
  return block.kind === "table" ? (
    <g>
      <Box block={block} colours={["#3d4248", "#2d3136", "#24272b"]} />
      <g transform={floorAt(block.h)}>
        {CONSOLE_LIGHTS.map((light) => (
          <rect
            fill={light.colour}
            filter={glow}
            height="0.22"
            key={light.key}
            width="0.32"
            x={block.x + 0.3 + light.column * 0.6}
            y={block.y + 0.25 + light.row * 0.5}
          />
        ))}
      </g>
    </g>
  ) : (
    <Chair
      back={1.9}
      block={block}
      colours={["#e6dbbd", "#c9bb98", "#ab9e7c"]}
    />
  );
}

function Cockpit({ blocks, id }: SceneProps) {
  const glow = `url(#${id}-glow)`;
  return (
    <g>
      <defs>
        <radialGradient cx="0.5" cy="0.55" id={`${id}-space`} r="0.7">
          <stop offset="0" stopColor="#2a3f7a" />
          <stop offset="0.6" stopColor="#0d1430" />
          <stop offset="1" stopColor="#05070f" />
        </radialGradient>
        <clipPath id={`${id}-viewport`}>
          <path d={VIEWPORT} />
        </clipPath>
      </defs>
      <Baseplate plate={["#5d636a", "#4b5056", "#3f4348"]} stud="#6c737a" />
      <g stroke="#2f3338" strokeWidth="0.05" transform={floorAt()}>
        {[3, 6, 9].map((x) => (
          <line key={x} x1={x} x2={x} y1="0" y2={FLOOR_DEPTH} />
        ))}
        <line x1="0" x2={FLOOR_WIDTH} y1="4.5" y2="4.5" />
      </g>
      <Walls cap="#9aa0a6" id={id} />
      <g transform={LEFT_WALL}>
        <g fill="none" stroke="#7d8287" strokeWidth="0.04">
          <rect height="3.3" width="2.4" x="0.4" y="0.3" />
          <rect height="3.3" width="2.3" x="6.4" y="0.3" />
          <line x1="3" x2="3" y1="0" y2="4" />
          <line x1="6.2" x2="6.2" y1="0" y2="4" />
        </g>
        <rect
          fill="#2b2f34"
          height="1.9"
          rx="0.1"
          width="2.6"
          x="3.3"
          y="1.1"
        />
        {PANEL_LIGHTS.map((light) => (
          <rect
            fill={light.colour}
            filter={glow}
            height="0.22"
            key={light.key}
            width="0.24"
            x={3.5 + light.column * 0.38}
            y={1.3 + light.row * 0.5}
          />
        ))}
        <rect fill="#8a8f94" height="0.5" width="1.5" x="0.8" y="2.6" />
        <rect fill="#8a8f94" height="0.9" width="1.2" x="7" y="0.6" />
        <rect fill="#ff8a3d" height="0.15" width="0.8" x="7.2" y="0.8" />
      </g>
      <g transform={BACK_WALL}>
        <g clipPath={`url(#${id}-viewport)`}>
          <rect fill={`url(#${id}-space)`} height="4" width="10" x="1" y="0" />
          <g
            opacity="0.9"
            stroke="#e8f2ff"
            strokeLinecap="round"
            strokeWidth="1.1"
          >
            {STREAKS.map((streak) => (
              <line
                key={streak.key}
                vectorEffect={THIN}
                x1={streak.from.u}
                x2={streak.to.u}
                y1={streak.from.v}
                y2={streak.to.v}
              />
            ))}
          </g>
          <ellipse
            cx="6"
            cy="2.2"
            fill="#fff"
            filter={glow}
            opacity="0.8"
            rx="0.5"
            ry="0.3"
          />
        </g>
        <g
          fill="none"
          stroke="#e3e5e7"
          strokeLinejoin="round"
          strokeWidth="2.6"
        >
          <path d={VIEWPORT} vectorEffect={THIN} />
          <path
            d="M6 0.9 L6 3.75 M4 0.9 L4.4 3.68 M8 0.9 L7.6 3.68 M2.4 2.1 Q6 2.45 9.6 2.1"
            vectorEffect={THIN}
          />
        </g>
        <rect fill="#8a8f94" height="0.35" width="1.2" x="0.4" y="0.25" />
        <rect fill="#8a8f94" height="0.35" width="1.2" x="10.4" y="0.25" />
      </g>
      <Furniture blocks={blocks} glow={glow} Piece={CockpitPiece} />
    </g>
  );
}

// ---------- Boardroom: Imperial briefing table ----------

/** Glowing strips along the floor and ceiling, with ribs between panels. */
function LightStrips({ glow, length }: { glow: string; length: number }) {
  const ribs = Array.from(
    { length: Math.floor(length / 2) },
    (_, index) => index * 2 + 0.9
  );
  return (
    <g>
      <g fill="#eaf4ff" filter={glow}>
        <rect height="0.12" width={length} x="0" y="0.18" />
        <rect height="0.1" width={length} x="0" y="3.62" />
      </g>
      <g fill="#545b63">
        {ribs.map((u) => (
          <rect height="3.32" key={u} width="0.22" x={u} y="0.3" />
        ))}
      </g>
    </g>
  );
}

function ImperialPiece({ block, glow }: PieceProps) {
  return block.kind === "table" ? (
    <g>
      <Box block={block} colours={["#16181b", "#0e0f11", "#0a0b0c"]} />
      <g transform={floorAt(block.h)}>
        <rect
          fill="none"
          filter={glow}
          height={block.d - 0.24}
          stroke="#bfe0ff"
          strokeWidth="0.07"
          width={block.w - 0.24}
          x={block.x + 0.12}
          y={block.y + 0.12}
        />
        <rect
          fill="#fff"
          height={block.d - 1}
          opacity="0.05"
          width={block.w - 1}
          x={block.x + 0.5}
          y={block.y + 0.5}
        />
      </g>
    </g>
  ) : (
    <Chair
      back={1.5}
      block={block}
      colours={["#2c3035", "#1d2023", "#141619"]}
    />
  );
}

function Imperial({ blocks, id }: SceneProps) {
  const glow = `url(#${id}-glow)`;
  return (
    <g>
      <defs>
        <radialGradient cx="0.5" cy="0.5" id={`${id}-pool`} r="0.5">
          <stop offset="0" stopColor="#cfe6ff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#cfe6ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-viewport`}>
          <rect height="2.3" width="4.2" x="2.4" y="1" />
        </clipPath>
      </defs>
      <Baseplate plate={["#4d535a", "#3c4147", "#30343a"]} stud="#5a6168" />
      <g transform={floorAt()}>
        <ellipse cx="6" cy="4.5" fill={`url(#${id}-pool)`} rx="5.5" ry="3.8" />
        <g stroke="#3d4248" strokeWidth="0.05">
          {[2, 4, 6, 8, 10].map((x) => (
            <line key={x} x1={x} x2={x} y1="0" y2={FLOOR_DEPTH} />
          ))}
          {[3, 6].map((y) => (
            <line key={y} x1="0" x2={FLOOR_WIDTH} y1={y} y2={y} />
          ))}
        </g>
      </g>
      <Walls cap="#9aa2ab" id={id} />
      <g transform={LEFT_WALL}>
        <LightStrips glow={glow} length={FLOOR_DEPTH} />
        <rect fill="#04060c" height="2.3" width="4.2" x="2.4" y="1" />
        {STARS.map((star) => (
          <circle
            cx={star.u}
            cy={star.v}
            fill="#fff"
            key={star.key}
            r={star.r}
          />
        ))}
        <g clipPath={`url(#${id}-viewport)`}>
          <circle cx="6.2" cy="0.2" fill="#3b6ea8" r="1.6" />
          <circle
            cx="6.2"
            cy="0.2"
            fill="none"
            filter={glow}
            r="1.6"
            stroke="#9fd0ff"
            strokeWidth="0.06"
          />
        </g>
        <g fill="none" stroke="#8a929b">
          <rect height="2.3" strokeWidth="0.12" width="4.2" x="2.4" y="1" />
          <line strokeWidth="0.1" x1="4.5" x2="4.5" y1="1" y2="3.3" />
        </g>
      </g>
      <g transform={BACK_WALL}>
        <LightStrips glow={glow} length={FLOOR_WIDTH} />
        <rect
          fill="#0a0b0d"
          height="2.3"
          stroke="#2b2f34"
          strokeWidth="0.08"
          width="4.8"
          x="3.6"
          y="1.1"
        />
        <g fill="none" filter={glow} stroke="#ff3b30" strokeWidth="1">
          <ellipse cx="6" cy="2.25" rx="0.9" ry="0.85" vectorEffect={THIN} />
          <ellipse cx="6" cy="2.25" rx="0.9" ry="0.25" vectorEffect={THIN} />
          <path
            d="M5.1 2.25 L6.9 2.25 M4 1.4 L5 1.4 M4 1.7 L4.7 1.7 M4 2.0 L4.9 2.0 M7.1 3.0 L8 3.0 M7.3 2.7 L8 2.7"
            vectorEffect={THIN}
          />
          <path
            d="M3.9 3.2 L4.6 2.7 L5.0 2.9 L5.3 2.5"
            strokeDasharray="0.2 0.15"
            vectorEffect={THIN}
          />
        </g>
      </g>
      <Furniture blocks={blocks} glow={glow} Piece={ImperialPiece} />
    </g>
  );
}

// ---------- Theatre: Rebel hangar briefing ----------

/** Temple stonework: four courses of blocks, staggered. */
function Masonry({ length }: { length: number }) {
  const joints: { key: string; u: number; v: number }[] = [];
  for (let v = 0; v < WALL_HEIGHT; v += 1) {
    for (let u = v % 2; u < length; u += 2) {
      joints.push({ key: `${u}-${v}`, u, v });
    }
  }
  return (
    <g stroke="#8f8570" strokeWidth="0.04">
      {[1, 2, 3].map((v) => (
        <line key={v} x1="0" x2={length} y1={v} y2={v} />
      ))}
      {joints.map((joint) => (
        <line
          key={joint.key}
          x1={joint.u}
          x2={joint.u}
          y1={joint.v}
          y2={joint.v + 1}
        />
      ))}
    </g>
  );
}

const PODIUM: Cuboid = { d: 0.8, h: 1.1, w: 1.4, x: 5.3, y: 0.6 };

/** A pilot's helmet hung on the seat back. */
function Helmet({ block }: { block: Block }) {
  const [x, y] = point(block.x + block.w / 2, block.y + 0.7, 1.1);
  return (
    <g>
      <path d={`M${x - 3} ${y + 1} a3 3 0 0 1 6 0 z`} fill="#f4f4f2" />
      <rect fill="#d9532c" height="0.7" width="6" x={x - 3} y={y + 0.4} />
    </g>
  );
}

function RebelPiece({ block }: PieceProps) {
  return (
    <g>
      <Chair
        back={1.1}
        block={block}
        colours={["#f08a3c", "#cf6f26", "#ae5b1d"]}
      />
      <Helmet block={block} />
    </g>
  );
}

function Rebel({ blocks, id }: SceneProps) {
  const glow = `url(#${id}-glow)`;
  const [holoX, holoY] = point(6, 1, PODIUM.h);
  return (
    <g>
      <Baseplate plate={["#b3a78b", "#9b9077", "#867c66"]} stud="#c2b799" />
      <rect
        fill="#e8b34a"
        height="0.25"
        opacity="0.8"
        transform={floorAt()}
        width="10.8"
        x="0.6"
        y="1.4"
      />
      <Walls cap="#d4cab0" id={id} />
      <g transform={LEFT_WALL}>
        <Masonry length={FLOOR_DEPTH} />
        <rect fill="#3f6b3a" height="1" width="3.6" x="2.8" y="2" />
        <rect
          fill="#9fd08a"
          height="0.35"
          opacity="0.7"
          width="3.6"
          x="2.8"
          y="2"
        />
        <rect
          fill="none"
          height="1"
          stroke="#7d7462"
          strokeWidth="0.1"
          width="3.6"
          x="2.8"
          y="2"
        />
        <rect fill="#5a5f63" height="1.4" width="0.9" x="7.2" y="0.6" />
        <rect
          fill="#5df28a"
          filter={glow}
          height="0.18"
          width="0.25"
          x="7.35"
          y="1.6"
        />
      </g>
      <g transform={BACK_WALL}>
        <Masonry length={FLOOR_WIDTH} />
        <rect
          fill="#07140d"
          height="2.6"
          stroke="#5a5f63"
          strokeWidth="0.12"
          width="8"
          x="2"
          y="1"
        />
        <g fill="none" filter={glow} stroke="#4cff8a" strokeWidth="1">
          <circle cx="4.4" cy="2.3" r="0.95" vectorEffect={THIN} />
          <circle cx="4.05" cy="2.75" r="0.22" vectorEffect={THIN} />
          <path d="M3.45 2.3 L5.35 2.3" vectorEffect={THIN} />
          <path
            d="M3.6 1.85 Q4.4 1.7 5.2 1.85 M3.6 2.75 Q4.4 2.9 5.2 2.75"
            opacity="0.6"
            vectorEffect={THIN}
          />
          <path
            d="M6.1 1.6 L9.5 1.6 L9.5 3.0 L6.1 3.0 Z"
            opacity="0.5"
            vectorEffect={THIN}
          />
          <path
            d="M6.3 2.3 L9.3 2.3"
            strokeDasharray="0.18 0.12"
            vectorEffect={THIN}
          />
          <path d="M9.1 2.15 L9.3 2.3 L9.1 2.45" vectorEffect={THIN} />
        </g>
        <circle cx="9" cy="2.3" fill="#ff4d3d" filter={glow} r="0.06" />
      </g>
      <Shadow block={PODIUM} />
      <Box block={PODIUM} colours={["#6b6f73", "#55595d", "#45484b"]} />
      <ellipse
        cx={holoX}
        cy={holoY}
        fill="#7fd6ff"
        filter={glow}
        opacity="0.9"
        rx="4"
        ry="2"
      />
      <Furniture blocks={blocks} glow={glow} Piece={RebelPiece} />
    </g>
  );
}

const SCENES = {
  boardroom: {
    back: ["#89919a", "#686f78"],
    draw: Imperial,
    left: ["#7a828b", "#5b626a"],
  },
  booth: {
    back: ["#d6d9db", "#b3b8bc"],
    draw: Cockpit,
    left: ["#c3c7ca", "#9ea3a8"],
  },
  theatre: {
    back: ["#d4c9ad", "#b8ad91"],
    draw: Rebel,
    left: ["#c6bb9f", "#a89d82"],
  },
} satisfies Record<
  RoomStyle,
  {
    back: [string, string];
    draw: (props: SceneProps) => ReactNode;
    left: [string, string];
  }
>;

export default function RoomDesign({
  capacity,
  name,
}: {
  capacity: number;
  name: string;
}) {
  // Gradient, filter and clip ids must be unique per card on the page.
  const id = `room${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { blocks, hiddenSeats, style } = layoutRoom(capacity);
  const scene = SCENES[style];
  const Scene = scene.draw;
  return (
    <svg
      aria-label={`${name}: ${SET_NAMES[style]} for ${capacity}`}
      className="h-auto w-full"
      role="img"
      viewBox="0 0 300 240"
    >
      <Defs back={scene.back} id={id} left={scene.left} />
      <Scene blocks={blocks} id={id} />
      {hiddenSeats > 0 ? (
        <text
          fill="#191c1f"
          fontSize="11"
          fontWeight="600"
          textAnchor="end"
          x="290"
          y="232"
        >
          +{hiddenSeats} more seats
        </text>
      ) : null}
    </svg>
  );
}
