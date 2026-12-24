import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Stage } from '@/components/room/Stage';
import { onStage, projectsInOrder } from '@/lib/content';
import {
  cameraAt,
  depth,
  HALF_HEIGHT,
  HALF_WIDTH,
  isTall,
  leanAt,
  lens,
  lightOf,
  placeScreens,
  poseFor,
  positionAt,
  project,
  screenAt,
  viewFrom,
  type Screen,
  type Stop,
  type Vec3,
} from '@/lib/room-camera';

const shown = projectsInOrder().filter(onStage);
const screens = placeScreens(shown.length);
const screenStops = screens.map((_, index): Stop => ({ kind: 'screen', index }));
/** The walk down the home page. The long read past the last screen is two stops: its first and last line. */
const stops: Stop[] = [
  { kind: 'arrive' },
  ...screenStops,
  { kind: 'beyond' },
  { kind: 'beyond' },
  { kind: 'overview' },
];

const WINDOWS = [
  [390, 844],
  [768, 1024],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [844, 390],
] as const;
const WIDE = WINDOWS.filter(([width, height]) => !isTall(width / height));
const TALL = WINDOWS.filter(([width, height]) => isTall(width / height));

const posesFor = (aspect: number) => stops.map((stop) => poseFor(stop, screens, aspect));
const viewOf = (stop: Stop, aspect: number) => viewFrom(poseFor(stop, screens, aspect));
/** Where the four corners of the nth screen land in the window when the camera shows it. */
const cornersAt = (index: number, width: number, height: number) => {
  const view = viewOf({ kind: 'screen', index }, width / height);
  const points = [-1, 1].flatMap((across) =>
    [-1, 1].map((up) => project(screens[index]!, across, up, view, width, height)),
  );
  expect(points).not.toContain(null);
  const [x, y] = [0, 1].map((axis) => points.map((point) => point![axis]!));
  return {
    left: Math.min(...x!),
    right: Math.max(...x!),
    top: Math.min(...y!),
    bottom: Math.max(...y!),
  };
};

describe('the screens', () => {
  it('stand left and right of the aisle in turn, each deeper than the last', () => {
    expect(screens).toHaveLength(6);
    screens.forEach(({ at }, i) => {
      expect(Math.sign(at[0])).toBe(i % 2 === 0 ? -1 : 1);
      if (i > 0) expect(at[2]).toBeLessThan(screens[i - 1]!.at[2]);
    });
  });

  it('are turned half toward the visitor, half toward the aisle', () => {
    for (const { at, facing } of screens) {
      expect(facing[1]).toBeGreaterThan(0.5);
      expect(facing[0] * at[0]).toBeLessThan(0);
      expect(Math.hypot(...facing)).toBeCloseTo(1, 10);
    }
  });
});

describe('at the stop of a screen', () => {
  it('covers both kinds of window', () => {
    expect(WIDE).toHaveLength(4);
    expect(TALL).toHaveLength(2);
  });

  it.each(WINDOWS)('shows it whole in a window of %i by %i', (width, height) => {
    screens.forEach((_, index) => {
      const { left, right, top, bottom } = cornersAt(index, width, height);
      expect(left, `screen ${index}`).toBeGreaterThanOrEqual(0);
      expect(right, `screen ${index}`).toBeLessThanOrEqual(width);
      expect(top, `screen ${index}`).toBeGreaterThanOrEqual(0);
      expect(bottom, `screen ${index}`).toBeLessThanOrEqual(height);
    });
  });

  // Home puts the words right of the first picture, left of the second, and so on.
  it.each(WIDE)('leaves 30%% of a %i by %i window to its words', (width, height) => {
    screens.forEach((_, index) => {
      const { left, right } = cornersAt(index, width, height);
      const free = index % 2 === 0 ? width - right : left;
      expect(free / width, `screen ${index}`).toBeGreaterThanOrEqual(0.3);
    });
  });

  it.each(TALL)('ends above 60%% of a %i by %i window, over its words', (width, height) => {
    screens.forEach((_, index) => {
      expect(cornersAt(index, width, height).bottom / height, `screen ${index}`).toBeLessThan(0.6);
    });
  });

  it.each(WINDOWS)('lights it and nothing else at %i by %i', (width, height) => {
    const aspect = width / height;
    stops.forEach((stop, position) => {
      if (stop.kind !== 'screen') return;
      const view = viewOf(stop, aspect);
      const lights = screens.map((screen, index) =>
        lightOf(index, position, stops, depth(screen.at, view), isTall(aspect)),
      );
      expect(lights).toEqual(screens.map((_, index) => (index === stop.index ? 1 : 0)));
    });
  });

  it.each(WINDOWS)('finds it under the pointer at its middle, at %i by %i', (width, height) => {
    screens.forEach((screen, index) => {
      const view = viewOf({ kind: 'screen', index }, width / height);
      const [x, y] = project(screen, 0, 0, view, width, height)!;
      expect(screenAt(x, y, screens, view, width, height)).toBe(index);
    });
  });
});

describe('past the last screen', () => {
  it.each(WINDOWS)('nothing is lit or in the way of reading, at %i by %i', (width, height) => {
    const aspect = width / height;
    const view = viewOf({ kind: 'beyond' }, aspect);
    stops.forEach((stop, position) => {
      if (stop.kind !== 'beyond') return;
      screens.forEach((screen, index) => {
        const away = depth(screen.at, view);
        expect(away).toBeLessThan(0);
        expect(lightOf(index, position, stops, away, isTall(aspect))).toBe(0);
      });
    });
    expect(screenAt(width / 2, height / 2, screens, view, width, height)).toBe(-1);
  });
});

/** A point as a screen sees it: across it, up it, and in front of it. */
const seenFrom = ({ at, facing: [nx, nz] }: Screen, point: Vec3): Vec3 => {
  const [x, y, z] = point.map((value, axis) => value - at[axis]!) as Vec3;
  return [x * nz - z * nx, y, x * nx + z * nz];
};

/** Whether the way from one point to the next goes through a screen. */
function goesThrough(screen: Screen, from: Vec3, to: Vec3) {
  const a = seenFrom(screen, from);
  const b = seenFrom(screen, to);
  if (a[2] * b[2] > 0 || a[2] === b[2]) return false;
  const t = a[2] / (a[2] - b[2]);
  return (
    Math.abs(a[0] + (b[0] - a[0]) * t) < HALF_WIDTH &&
    Math.abs(a[1] + (b[1] - a[1]) * t) < HALF_HEIGHT
  );
}

describe('the walk', () => {
  const STEP = 1 / 500;
  const last = stops.length - 1;

  it.each(WINDOWS)('stands at every stop as planned, at %i by %i', (width, height) => {
    const poses = posesFor(width / height);
    poses.forEach((pose, position) => {
      const { eye, look } = cameraAt(position, stops, poses);
      eye.forEach((value, axis) => expect(value).toBeCloseTo(pose.eye[axis]!, 10));
      look.forEach((value, axis) => expect(value).toBeCloseTo(pose.look[axis]!, 10));
    });
  });

  it('notices a camera that goes through a screen (self-test)', () => {
    const [screen] = screens;
    const [x, y, z] = screen!.at;
    expect(goesThrough(screen!, [x, y, z + 1], [x, y, z - 1])).toBe(true);
    expect(goesThrough(screen!, [x, y + 1.5, z + 1], [x, y + 1.5, z - 1])).toBe(false);
    expect(goesThrough(screen!, [0, y, z + 1], [0, y, z - 1])).toBe(false);
  });

  // The shader leaves out a screen that is lit less than this, so walking through one cannot be seen.
  const DRAWN_FROM = 0.004;

  // The mouse at either edge of the window leans the visitor sideways, so the walk is checked leaning too.
  it.each(WINDOWS)('never goes through a lit screen, at %i by %i', (width, height) => {
    const aspect = width / height;
    const poses = posesFor(aspect);
    const crossed: string[] = [];
    for (const lean of [-1, -0.5, 0, 0.5, 1]) {
      const viewAt = (position: number) =>
        viewFrom(cameraAt(position, stops, poses), [lean * leanAt(position), 0]);
      let before = viewAt(0).eye;
      for (let i = 1; i <= last / STEP; i++) {
        const position = i * STEP;
        const view = viewAt(position);
        screens.forEach((screen, index) => {
          if (!goesThrough(screen, before, view.eye)) return;
          const light = lightOf(index, position, stops, depth(screen.at, view), isTall(aspect));
          if (light >= DRAWN_FROM)
            crossed.push(
              `screen ${index} at ${position.toFixed(2)} leaning ${lean}, lit ${light.toFixed(2)}`,
            );
        });
        before = view.eye;
      }
    }
    expect(crossed).toEqual([]);
  });

  it('follows the whole lean at a stop, and little of it halfway between two', () => {
    stops.forEach((_, position) => expect(leanAt(position)).toBeCloseTo(1, 10));
    expect(leanAt(2.5)).toBeCloseTo(0.3, 10);
  });

  it('follows the scroll one way, with every stop at its own mark', () => {
    // Uneven, with two marks one pixel apart: the engine keeps at least that between them.
    const marks = [0, 1278, 2250, 3222, 3223, 6138, 9000];
    marks.forEach((mark, index) => expect(positionAt(mark, marks)).toBe(index));
    let before = -Infinity;
    for (let scroll = -200; scroll <= 9200; scroll++) {
      const position = positionAt(scroll, marks);
      expect(position).toBeGreaterThanOrEqual(before);
      before = position;
    }
    expect(positionAt(-200, marks)).toBe(0);
    expect(positionAt(9200, marks)).toBe(marks.length - 1);
  });
});

// Home opens on real pictures turned by CSS, and the drawn room fades in over them. The two views must
// be one, so every number in the .stage rules has its twin in lib/room-camera.ts.
describe('the opening view in globals.css', () => {
  const css = readFileSync('src/app/globals.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const [all, wideRules, ratio, tallRules] =
    /(\.stage \{[\s\S]*?)@media \(max-aspect-ratio: (\d+\/\d+)\) \{\s*(\.stage \{[\s\S]*?\n {2}\})/.exec(
      css,
    ) ?? [];
  const rulesOf = (tall: boolean) => (tall ? tallRules : wideRules) ?? '';
  const ruleOf = (rules: string, selector: string) =>
    rules.split(`${selector} {`)[1]?.split('}')[0] ?? '';

  const ARG = String.raw`(?:0|calc\(\s*var\(--unit\) \* (-?[\d.]+|var\(--[xz]\))\s*\))`;
  /** The three lengths of a translate3d(), counted in units of the room. */
  const moveOf = (rule: string) =>
    new RegExp(String.raw`translate3d\(\s*${ARG},\s*${ARG},\s*${ARG}\s*\)`)
      .exec(rule)
      ?.slice(1)
      .map((value) => value ?? '0');
  const turnOf = (rule: string, axis: 'X' | 'Y') =>
    (Number(new RegExp(`rotate${axis}\\((-?[\\d.]+)deg\\)`).exec(rule)?.[1] ?? 0) * Math.PI) / 180;
  const lensOf = (tall: boolean) => Number(/--lens: ([\d.]+)lvh/.exec(rulesOf(tall))?.[1]);
  const unitsOf = (rule: string, property: string) =>
    Number(
      new RegExp(`(?:^|\\s)${property}: calc\\(var\\(--unit\\) \\* ([\\d.]+)\\)`).exec(rule)?.[1],
    );

  const markup = renderToStaticMarkup(Stage({ projects: shown, sizes: '1px' }));
  /** Farthest first in the page, so the last one is the first screen. */
  const placed = [...markup.matchAll(/--x:(-?[\d.]+);--z:(-?[\d.]+);--turn:(-?[\d.]+)/g)]
    .map(([, x, z, turn]) => ({ x: Number(x), z: Number(z), turn: Number(turn) }))
    .reverse();

  it('has the rules this test reads', () => {
    expect(all).toBeDefined();
    expect(moveOf(ruleOf(rulesOf(false), '.stage-eye'))).toHaveLength(3);
    expect(moveOf(ruleOf(rulesOf(true), '.stage-eye'))).toHaveLength(3);
    expect(moveOf(ruleOf(rulesOf(false), '.stage-screen'))).toHaveLength(3);
  });

  it('shows the screens that are lit when the room opens', () => {
    const engine = readFileSync('src/components/room/engine.ts', 'utf8');
    expect(placed).toHaveLength(Number(/const LIT_AT_START = (\d+);/.exec(engine)?.[1]));
  });

  it('changes from wide to tall at the same shape of window', () => {
    const [width, height] = ratio!.split('/').map(Number) as [number, number];
    // max-aspect-ratio includes the ratio itself.
    expect(isTall(width / height)).toBe(true);
    expect(isTall((width + 0.01) / height)).toBe(false);
  });

  it('has screens of the same size and height', () => {
    const rule = ruleOf(rulesOf(false), '.stage-screen');
    expect(unitsOf(rule, 'width')).toBe(HALF_WIDTH * 2);
    expect(unitsOf(rule, 'height')).toBe(HALF_HEIGHT * 2);
    expect(rule).toContain(
      `margin: calc(var(--unit) * -${HALF_HEIGHT}) 0 0 calc(var(--unit) * -${HALF_WIDTH})`,
    );
    expect(moveOf(rule)).toEqual(['var(--x)', String(-screens[0]!.at[1]), 'var(--z)']);
  });

  describe.each([
    ['wide', false, WIDE],
    ['tall', true, TALL],
  ] as const)('on a %s window', (_name, tall, windows) => {
    const [firstWidth, firstHeight] = windows[0]!;
    const { eye, look } = poseFor({ kind: 'arrive' }, screens, firstWidth / firstHeight);
    const rule = ruleOf(rulesOf(tall), '.stage-eye');

    it('has the lens and the eye of the camera', () => {
      // The camera counts its lens in half windows.
      expect(lensOf(tall)).toBeCloseTo(lens(firstWidth / firstHeight) * 50, 10);
      expect(rule).toMatch(/transform: translateZ\(var\(--lens\)\) rotateX/);
      // The room moves instead of the eye; and down is positive in CSS.
      expect(moveOf(rule)!.map(Number)).toEqual([-eye[0], eye[1], -eye[2]].map((n) => n + 0));
    });

    it('looks the same way', () => {
      const [x, y, z] = look.map((value, axis) => value - eye[axis]!) as Vec3;
      const degrees = (angle: number) => (angle * 180) / Math.PI;
      expect(degrees(turnOf(rule, 'X'))).toBeCloseTo(degrees(Math.atan2(y, Math.hypot(x, z))), 2);
      expect(degrees(turnOf(rule, 'Y'))).toBeCloseTo(degrees(Math.atan2(x, -z)), 2);
    });

    // All of it together, as a browser works it out: turn and place the picture, move the room,
    // turn it, then divide by the distance.
    it.each(windows)('puts every corner where the room draws it, at %i by %i', (width, height) => {
      const unit = 16 * Number(/--unit: ([\d.]+)rem/.exec(rulesOf(false))![1]);
      const lensPx = (lensOf(tall) / 100) * height;
      const [mx, my, mz] = moveOf(rule)!.map(Number) as Vec3;
      const pitch = turnOf(rule, 'X');
      const yaw = turnOf(rule, 'Y');
      const view = viewOf({ kind: 'arrive' }, width / height);
      placed.forEach(({ x, z, turn }, index) => {
        for (const across of [-1, 1]) {
          for (const up of [-1, 1]) {
            const px = (across * HALF_WIDTH * Math.cos(turn) + x + mx) * unit;
            const py = (-up * HALF_HEIGHT - screens[index]!.at[1] + my) * unit;
            const pz = (-across * HALF_WIDTH * Math.sin(turn) + z + mz) * unit;
            const [sx, sz] = [
              px * Math.cos(yaw) + pz * Math.sin(yaw),
              pz * Math.cos(yaw) - px * Math.sin(yaw),
            ];
            const [ty, tz] = [
              py * Math.cos(pitch) - sz * Math.sin(pitch),
              py * Math.sin(pitch) + sz * Math.cos(pitch),
            ];
            // translateZ(lens) and perspective(lens) cancel: what is left is the distance ahead.
            const scale = lensPx / -tz;
            const drawn = project(screens[index]!, across, up, view, width, height)!;
            const corner = `screen ${index}, corner ${across} ${up}`;
            expect(Math.abs(width / 2 + sx * scale - drawn[0]), corner).toBeLessThan(0.5);
            expect(Math.abs(height / 2 + ty * scale - drawn[1]), corner).toBeLessThan(0.5);
          }
        }
      });
    });
  });
});
