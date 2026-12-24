// The room on the home page: where the screens stand and how the camera moves past them. Pure numbers,
// so the path is unit-tested without a browser; components/room/engine.ts draws it.

export type Vec3 = [number, number, number];

export interface Screen {
  /** The middle of the screen. It is 3.2 wide and 2 high. */
  at: Vec3;
  /** The way it faces, as x and z: always half toward the visitor, half toward the aisle. */
  facing: [number, number];
}

export interface Pose {
  eye: Vec3;
  look: Vec3;
}

/** What a section of the page asks the camera to do. */
export type Stop =
  | { kind: 'arrive' }
  | { kind: 'screen'; index: number }
  /** Past the last screen: an empty, dark end of the room, for reading. */
  | { kind: 'beyond' }
  /** Back at the start, higher: the whole room at once. */
  | { kind: 'overview' };

export const HALF_WIDTH = 1.6;
export const HALF_HEIGHT = 1;
const SPACING = 6.2;
const ASIDE = 2.35;
const HEIGHT = 1.1;
const TURN = 0.62;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, add(b, a, -1), t);
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
export const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Screens stand left and right of an aisle in turn, each turned toward it. */
export function placeScreens(count: number): Screen[] {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const angle = -side * TURN;
    return {
      at: [side * ASIDE, HEIGHT, -i * SPACING],
      facing: [Math.sin(angle), Math.cos(angle)],
    };
  });
}

/**
 * A window no wider than this for its height stacks each picture over its text; globals.css asks the same
 * (13/10). The engine passes the stylesheet's own answer as `tall`: with a phone's address bar showing,
 * the window it measures is shorter than the canvas.
 */
const TALL_UP_TO = 1.3;
export const isTall = (aspect: number) => aspect <= TALL_UP_TO;

/** Lens: longer on a wide window, wider on a tall one. */
export const lens = (aspect: number, tall = isTall(aspect)) => (tall ? 2.5 : 3.3);

/**
 * How far the camera stands from a screen it shows. On a tall window the screen fills 88% of the
 * width, up to 72% of the height across: any wider and its top would slide under the header.
 */
function readingDistance(aspect: number, tall: boolean) {
  if (!tall) return 6.9;
  return (2 * HALF_WIDTH * lens(aspect, tall)) / (2 * Math.min(0.88 * aspect, 0.72));
}

export function poseFor(
  stop: Stop,
  screens: readonly Screen[],
  aspect: number,
  tall = isTall(aspect),
): Pose {
  if (stop.kind === 'arrive') {
    return tall
      ? { eye: [0, 2.2, 15], look: [0, 0.55, 0] }
      : { eye: [0.15, 1.7, 12.2], look: [-0.95, 0.62, 0] };
  }
  if (stop.kind === 'overview') {
    return tall
      ? { eye: [0, 6.4, 19], look: [0, -3.4, -6] }
      : { eye: [0, 5, 15.5], look: [0, -1.5, -6] };
  }
  if (stop.kind === 'beyond') {
    const end = -(screens.length - 1) * SPACING;
    return { eye: [0, 1.5, end - 3], look: [0, 1.35, end - 14] };
  }
  const screen = screens[stop.index]!;
  const side = stop.index % 2 === 0 ? 1 : -1;
  const [nx, nz] = screen.facing;
  const along: Vec3 = [nz, 0, -nx];
  const distance = readingDistance(aspect, tall);
  // On a wide window the screen stands to one side, leaving room for its text on the other.
  const offset = tall ? 0 : side * 1.05;
  const eye = add(
    add(screen.at, [nx, 0, nz], distance),
    along,
    offset + side * (tall ? 0.09 * distance : 1.25),
  );
  const look = add(screen.at, along, offset);
  eye[1] = tall ? 1.5 : 1.35;
  // On a tall window the bottom of the screen sits just under the middle, with the text below it.
  look[1] = tall ? 0.1 + (0.06 * distance) / lens(aspect, tall) : 1.02;
  return { eye, look };
}

/**
 * The part of the way between two stops, holding still for a moment at each. The first leg doesn't wait:
 * the first notch of scroll has to show that this is a room.
 */
function travel(part: number, leaving: boolean) {
  const HOLD = 0.12;
  if (leaving) return 1 - (1 - Math.min(1, Math.max(0, part / (1 - HOLD)))) ** 2;
  const t = Math.min(1, Math.max(0, (part - HOLD) / (1 - 2 * HOLD)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** The camera at any point of the walk; `position` 2.5 is halfway from the third stop to the fourth. */
export function cameraAt(position: number, stops: readonly Stop[], poses: readonly Pose[]): Pose {
  const last = poses.length - 1;
  const from = Math.min(Math.max(0, Math.floor(position)), Math.max(0, last - 1));
  const to = Math.min(last, from + 1);
  const t = travel(position - from, stops[from]?.kind === 'arrive');
  const eye = mix(poses[from]!.eye, poses[to]!.eye, t);
  const look = mix(poses[from]!.look, poses[to]!.look, t);
  // Between screens the camera takes to the middle of the aisle first and turns to the next side once it
  // is past, so it goes by a screen instead of cutting through it. On the way out it rises over them.
  const swing = Math.sin(t * Math.PI);
  if (stops[from]?.kind !== 'arrive') {
    const leaving = stops[to]?.kind === 'overview';
    eye[0] *= 1 - swing * 0.9;
    eye[1] += swing * (leaving ? 0.9 : 0.35);
    if (stops[to]?.kind === 'screen') eye[2] -= swing * 1.6;
  }
  return { eye, look };
}

/** How much of the visitor's lean counts: all of it at a stop, little while the camera goes by a screen. */
export const leanAt = (position: number) =>
  1 - 0.7 * Math.sin(Math.PI * (position - Math.floor(position)));

export interface View {
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  ahead: Vec3;
}

/** The camera's axes; `lean` (each -1 to 1) shifts the visitor a little within the room. */
export function viewFrom(pose: Pose, lean: readonly [number, number] = [0, 0]): View {
  const facing = unit(add(pose.look, pose.eye, -1));
  const eye = add(pose.eye, unit(cross(facing, [0, 1, 0])), lean[0] * 1.05);
  eye[1] = Math.max(0.3, eye[1] - lean[1] * 0.5);
  const ahead = unit(add(pose.look, eye, -1));
  const right = unit(cross(ahead, [0, 1, 0]));
  return { eye, right, up: cross(right, ahead), ahead };
}

/** How far in front of the camera a point is. */
export const depth = (point: Vec3, view: View) => dot(add(point, view.eye, -1), view.ahead);

/** Where a point of a screen (-1 to 1 across and up) lands in a window, in pixels. */
export function project(
  screen: Screen,
  across: number,
  up: number,
  view: View,
  width: number,
  height: number,
): [number, number] | null {
  const [nx, nz] = screen.facing;
  const point = add(screen.at, [
    nz * across * HALF_WIDTH,
    up * HALF_HEIGHT,
    -nx * across * HALF_WIDTH,
  ]);
  const away = add(point, view.eye, -1);
  const z = dot(away, view.ahead);
  if (z <= 0.1) return null;
  const f = lens(width / height);
  return [
    width / 2 + ((dot(away, view.right) * f) / z) * (height / 2),
    height / 2 - ((dot(away, view.up) * f) / z) * (height / 2),
  ];
}

/** The nearest screen under a point of the window, or -1. */
export function screenAt(
  x: number,
  y: number,
  screens: readonly Screen[],
  view: View,
  width: number,
  height: number,
  tall = isTall(width / height),
): number {
  const sx = (x * 2 - width) / height;
  const sy = (height - y * 2) / height;
  const f = lens(width / height, tall);
  const ray = unit(add(add(add([0, 0, 0], view.right, sx), view.up, sy), view.ahead, f));
  let found = -1;
  let nearest = Infinity;
  screens.forEach(({ at, facing }, i) => {
    const normal: Vec3 = [facing[0], 0, facing[1]];
    const slope = dot(ray, normal);
    if (slope > -0.001) return;
    const t = dot(add(at, view.eye, -1), normal) / slope;
    if (t < 0.2 || t >= nearest) return;
    const hit = add(add(view.eye, ray, t), at, -1);
    const across = hit[0] * facing[1] - hit[2] * facing[0];
    if (Math.abs(across) < HALF_WIDTH && Math.abs(hit[1]) < HALF_HEIGHT) {
      found = i;
      nearest = t;
    }
  });
  return found;
}

/**
 * How brightly a screen is lit at a point of the walk, 0 to 1. While one is being read the others go
 * dark, so nothing sits behind its text; on a tall window a screen also fades as the camera
 * passes it.
 */
export function lightOf(
  screen: number,
  position: number,
  stops: readonly Stop[],
  away: number,
  tall: boolean,
): number {
  const nearest = Math.min(stops.length - 1, Math.max(0, Math.round(position)));
  const stop = stops[nearest]!;
  const settled = 1 - smoothstep(0.16, 0.46, Math.abs(position - nearest));
  if (stop.kind === 'screen' && stop.index === screen) return 1;
  let light = stop.kind === 'screen' || stop.kind === 'beyond' ? 1 - settled : 1;
  if (tall && stop.kind !== 'overview') light *= smoothstep(3, 8, away);
  return light;
}

/** Which point of the walk a scroll position is at, given each stop's own scroll position. */
export function positionAt(scroll: number, marks: readonly number[]): number {
  for (let i = 0; i < marks.length - 1; i++) {
    const from = marks[i]!;
    const to = marks[i + 1]!;
    if (scroll < to) return i + Math.max(0, (scroll - from) / Math.max(1, to - from));
  }
  return Math.max(0, marks.length - 1);
}
