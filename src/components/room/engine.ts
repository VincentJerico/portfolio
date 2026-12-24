import {
  cameraAt,
  depth,
  leanAt,
  lens,
  lightOf,
  placeScreens,
  poseFor,
  positionAt,
  screenAt,
  smoothstep,
  viewFrom,
  type Pose,
  type Stop,
  type Vec3,
  type View,
} from '@/lib/room-camera';
import { fragment, VERTEX } from './shader';

/** A part of the page the camera stops for, in page order. */
export interface Station {
  stop: Stop;
  /** Its element; the engine marks it `data-near` while the camera is there. */
  element: HTMLElement;
}

export interface RoomOptions {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  /** The page's own pictures, one per screen: the room shows exactly what the page shows. */
  pictures: readonly HTMLImageElement[];
  stations: readonly Station[];
  isDay: () => boolean;
  /** The first frame is on the canvas. */
  onReady: () => void;
  /** The room cannot run here (or no longer can): the page goes back to its own pictures. */
  onFail: () => void;
}

export interface Room {
  destroy(): void;
}

/** The page's two background colours (tokens.css), squared like every colour in the shader. */
const NIGHT: Vec3 = [0.0112, 0.0096, 0.0178];
const DAY: Vec3 = [0.72, 0.712, 0.742];
/** Three screens are lit when the room opens, as in the still picture before it; the rest follow. */
const LIT_AT_START = 3;
const BETWEEN_LIGHTS = 220;
/** The canvas never holds more than this many pixels per CSS pixel, and drops below 1 if it must. */
const MAX_DENSITY = 1.5;
const MIN_QUALITY = 0.5;
/** One slow look around when the room opens (ms): under the 5 s of WCAG 2.2.2, and only once. */
const LOOK_AROUND = 4600;

const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

/** The average colour of a picture, squared like every colour in the shader. */
function averageOf(picture: HTMLImageElement, scratch: CanvasRenderingContext2D): Vec3 {
  scratch.imageSmoothingQuality = 'high';
  scratch.drawImage(picture, 0, 0, 16, 16);
  scratch.drawImage(scratch.canvas, 0, 0, 16, 16, 0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = scratch.getImageData(0, 0, 1, 1).data;
  return [(r / 255) ** 2, (g / 255) ** 2, (b / 255) ** 2];
}

/** Resolves when the picture has its pixels. A lazy one is asked for now. */
function loaded(picture: HTMLImageElement): Promise<void> {
  picture.loading = 'eager';
  return new Promise((resolve, reject) => {
    const failed = () => reject(new Error('picture failed'));
    if (picture.complete && picture.naturalWidth > 0) resolve();
    else if (picture.complete && picture.currentSrc) failed();
    picture.addEventListener('load', () => resolve(), { once: true });
    picture.addEventListener('error', failed, { once: true });
  });
}

export function openRoom(options: RoomOptions): Room {
  const { canvas, gl, pictures, stations, isDay, onReady, onFail } = options;
  const screens = placeScreens(pictures.length).map((screen) => ({
    ...screen,
    texture: null as WebGLTexture | null,
    tint: [0, 0, 0] as Vec3,
    /** When its light comes on (ms), and how far it has come, 0 to 1. */
    onAt: Infinity,
    on: 0,
    /** How bright it was in the last frame. */
    light: 0,
  }));
  const abort = new AbortController();
  const { signal } = abort;

  // Compiling can take a while: the driver works on it in parallel, and nothing here asks for the
  // result until it says it is done.
  const program = gl.createProgram();
  const shaders = (
    [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment(screens.length)],
    ] as const
  ).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  const parallel = gl.getExtension('KHR_parallel_shader_compile');

  const uniforms = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
    return uniforms.get(name)!;
  };

  let linked = false;
  let ready = false;
  /** The first screens still waiting for their picture; the room opens when they are all lit. */
  let starting = Math.min(LIT_AT_START, pictures.length);
  let gone = false;
  let frame = 0;
  let before = 0;
  let width = 1;
  let height = 1;
  let tall = false;
  let quality = 1;
  let slowFrames = 0;
  /** The canvas needs a new size: done just before the next frame, because it clears the picture. */
  let stale = false;
  let stops: Stop[] = [];
  let poses: Pose[] = [];
  let marks: number[] = [];
  /** Where a stop's words show: from one scroll position to another, while the camera is near. */
  let holds: { element: HTMLElement; index: number; from: number; to: number }[] = [];
  let position = 0;
  let placed = false;
  const pointer = { x: 0, y: 0 };
  const lean: [number, number] = [0, 0];
  let openedAt = 0;
  let glance = 0;
  /** The visitor has scrolled or moved the mouse: the room stops looking around by itself. */
  let taken = false;
  let forward = true;
  let hovered = -1;
  let view: View | null = null;
  let focus = 13;
  let day = isDay() ? 1 : 0;
  let wall: Vec3 = day ? DAY : NIGHT;

  const upload = (index: number) => {
    const screen = screens[index]!;
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pictures[index]!);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    screen.texture = texture;
    screen.tint = averageOf(pictures[index]!, scratch);
  };
  const scratch = Object.assign(document.createElement('canvas'), {
    width: 16,
    height: 16,
  }).getContext('2d', { willReadFrequently: true })!;

  /** Where every station is on the page, and how the camera frames it in this window. */
  const measure = () => {
    width = window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    tall = window.matchMedia('(max-aspect-ratio: 13/10)').matches;
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY) * quality;
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    gl.viewport(0, 0, canvas.width, canvas.height);

    stops = [];
    marks = [];
    holds = [];
    const inner = window.innerHeight;
    const end = document.documentElement.scrollHeight - inner;
    for (const { stop, element } of stations) {
      const box = element.getBoundingClientRect();
      const top = box.top + window.scrollY;
      const middle = top + (box.height - inner) / 2;
      const at =
        stop.kind === 'arrive'
          ? [0]
          : stop.kind === 'overview'
            ? [end]
            : stop.kind === 'screen'
              ? [middle]
              : // A long read: the camera waits at its first and its last line.
                [Math.min(top - inner * 0.25, middle), Math.max(top + box.height - inner, middle)];
      for (const mark of at) {
        stops.push(stop);
        marks.push(Math.min(end, Math.max(mark, (marks.at(-1) ?? -1) + 1)));
      }
      // The name goes before the first screen comes up behind it.
      if (stop.kind === 'arrive')
        holds.push({
          element,
          index: stops.length - 1,
          from: -Infinity,
          to: inner * (tall ? 0.12 : 0.07),
        });
      if (stop.kind === 'screen') {
        // Its text shows while the camera is there, and is gone before it slides under the top bar.
        const text = (
          element.querySelector('[data-scene-text]') ?? element
        ).getBoundingClientRect();
        const textTop = text.top + window.scrollY;
        const textEnd = text.bottom + window.scrollY;
        holds.push({
          element,
          index: stops.length - 1,
          from: middle - inner * 0.42,
          // Under its picture they are pinned (globals.css), and go before the picture leaves. Beside it
          // they scroll: on a short window they start near the bar, so they still show at the stop
          // itself, and until their last line has been on screen.
          to: tall
            ? middle + inner * 0.32
            : Math.max(textTop - 88, middle + inner * 0.08, textEnd - inner + 24),
        });
      }
    }
    const aspect = width / height;
    poses = stops.map((stop) => poseFor(stop, screens, aspect, tall));
    wake();
  };

  const draw = (now: number) => {
    frame = 0;
    if (gone || !linked) return;
    if (stale) {
      stale = false;
      measure();
    }
    // A late frame carries a time from before it was asked for: never step backwards.
    const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
    before = now;

    const wanted = positionAt(window.scrollY, marks);
    if (!placed) {
      position = wanted;
      placed = true;
    }
    if (Math.abs(wanted - position) > 0.01) forward = wanted > position;
    position += (wanted - position) * ease(dt, 5.5);
    if (Math.abs(wanted - position) < 0.0004) position = wanted;
    lean[0] += (pointer.x - lean[0]) * ease(dt, 3);
    lean[1] += (pointer.y - lean[1]) * ease(dt, 3);
    let moving =
      position !== wanted || Math.abs(pointer.x - lean[0]) + Math.abs(pointer.y - lean[1]) > 0.002;

    // The room looks once to either side as it opens, so it is seen to have depth before any scroll.
    const since = openedAt ? (now - openedAt) / LOOK_AROUND : 1;
    const looking = since < 1 && !taken;
    const wantedGlance = looking
      ? Math.sin(Math.PI * 2 * since) * Math.sin(Math.PI * since) * 0.9
      : 0;
    glance += (wantedGlance - glance) * ease(dt, 6);
    if (looking || Math.abs(glance) > 0.002) moving = true;

    const wantedDay = isDay() ? 1 : 0;
    day += (wantedDay - day) * ease(dt, 4);
    if (Math.abs(wantedDay - day) < 0.002) day = wantedDay;
    else moving = true;

    const nearest = Math.min(stops.length - 1, Math.round(position));
    const stop = stops[nearest]!;
    const pose = cameraAt(position, stops, poses);
    const leaning = leanAt(position);
    view = viewFrom(pose, [(lean[0] + glance) * leaning, lean[1] * leaning]);

    for (const hold of holds) {
      const near =
        Math.abs(position - hold.index) < 0.42 &&
        window.scrollY > hold.from &&
        window.scrollY < hold.to;
      if (near !== hold.element.hasAttribute('data-near'))
        hold.element.toggleAttribute('data-near', near);
    }

    const lit = screens.map((screen, index) => {
      if (now >= screen.onAt && screen.on < 1) screen.on = Math.min(1, screen.on + dt * 0.9);
      if (screen.onAt < Infinity && screen.on < 1) moving = true;
      const away = depth(screen.at, view!);
      const on = screen.on * screen.on * (3 - 2 * screen.on);
      const shown = stop.kind === 'screen' && stop.index === index;
      const answer = index === hovered && !shown ? 1.35 : 1;
      screen.light = on * lightOf(index, position, stops, away, tall);
      return { screen, away, light: screen.light * answer };
    });
    // Back to front, so nearer screens cover farther ones.
    lit.sort((a, b) => b.away - a.away);

    gl.useProgram(program);
    lit.forEach(({ screen, light }, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, screen.texture);
      gl.uniform1i(uniform(`shot${unit}`), unit);
      gl.uniform3fv(uniform(`at[${unit}]`), screen.at);
      gl.uniform2fv(uniform(`facing[${unit}]`), screen.facing);
      gl.uniform1f(uniform(`light[${unit}]`), screen.texture ? light : 0);
      gl.uniform3fv(uniform(`tint[${unit}]`), screen.tint);
    });

    const current = stop.kind === 'screen' ? screens[stop.index]! : null;
    // The eye goes ahead of the feet: focus is on the next screen before the last one has passed.
    const from = Math.min(Math.floor(position), stops.length - 1);
    const to = Math.min(from + 1, stops.length - 1);
    const focusAt = (at: Stop) =>
      at.kind === 'screen'
        ? depth(screens[at.index]!.at, view!)
        : { arrive: 13, beyond: 9, overview: 24 }[at.kind];
    const ahead = forward
      ? smoothstep(0.28, 0.44, position - from)
      : smoothstep(0.56, 0.72, position - from);
    const wantedFocus =
      focusAt(stops[from]!) + (focusAt(stops[to]!) - focusAt(stops[from]!)) * ahead;
    focus += (wantedFocus - focus) * ease(dt, 5);
    // The whole room takes a little of the colour of the picture being read.
    const tint = current?.tint ?? [0.1, 0.1, 0.1];
    const wantedWall = NIGHT.map((dark, i) => {
      const night = dark + tint[i]! * 0.011;
      const lights = DAY[i]! + (tint[i]! - 0.4) * 0.03;
      return night + (lights - night) * day;
    }) as Vec3;
    wall = wall.map((value, i) => value + (wantedWall[i]! - value) * ease(dt, 3)) as Vec3;
    if (wall.some((value, i) => Math.abs(value - wantedWall[i]!) > 0.0008)) moving = true;

    gl.uniform2f(uniform('size'), canvas.width, canvas.height);
    gl.uniform3fv(uniform('eye'), view.eye);
    gl.uniform3fv(uniform('right'), view.right);
    gl.uniform3fv(uniform('up'), view.up);
    gl.uniform3fv(uniform('ahead'), view.ahead);
    gl.uniform3fv(uniform('wall'), wall);
    gl.uniform1f(uniform('lens'), lens(width / height, tall));
    gl.uniform1f(uniform('focus'), focus);
    gl.uniform1f(uniform('day'), day);
    gl.uniform1f(uniform('tall'), tall ? 1 : 0);
    gl.uniform1f(uniform('seed'), (now / 1000) % 10);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!ready && starting === 0 && screens.some((screen) => screen.on > 0.98)) {
      ready = true;
      openedAt = now;
      moving = true;
      onReady();
    }
    if (!moving) return;
    // A computer that can't keep up gets a softer picture rather than a slower one. A steady 30 frames
    // a second is not that: it is how phones and laptops save their battery.
    slowFrames = dt > 0.04 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 14 && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8);
      slowFrames = 0;
      stale = true;
    }
    wake();
  };

  /** Draws the next frame. The room stands still, and costs nothing, until something moves. */
  const wake = () => {
    if (gone || frame) return;
    frame = requestAnimationFrame(draw);
    if (performance.now() - before > 100) before = performance.now() - 16;
  };

  const start = () => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    linked = true;
    measure();

    // One picture goes to the graphics card per frame, so none of them holds up the page.
    let queue = Promise.resolve();
    const opened = performance.now();
    pictures.forEach((picture, index) => {
      void loaded(picture)
        .then(() => {
          queue = queue.then(
            () =>
              new Promise((resolve) => {
                requestAnimationFrame(() => {
                  if (!gone) {
                    upload(index);
                    const screen = screens[index]!;
                    if (index < LIT_AT_START) {
                      screen.on = 1;
                      screen.onAt = 0;
                      starting -= 1;
                    } else {
                      screen.onAt = Math.max(
                        performance.now(),
                        opened + (index - LIT_AT_START + 1) * BETWEEN_LIGHTS,
                      );
                    }
                    wake();
                  }
                  resolve();
                });
              }),
          );
        })
        // A picture that never arrives leaves its screen dark; the page still has its text and link.
        .catch(() => {
          if (index < LIT_AT_START) starting -= 1;
          wake();
        });
    });
  };

  const waitForLink = () => {
    if (gone) return;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      requestAnimationFrame(waitForLink);
      return;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      fail();
      return;
    }
    start();
  };

  const destroy = () => {
    if (gone) return;
    gone = true;
    abort.abort();
    observer.disconnect();
    themes.disconnect();
    cancelAnimationFrame(frame);
    for (const { element } of holds) element.removeAttribute('data-near');
    document.documentElement.style.removeProperty('--room-cursor');
    for (const { texture } of screens) gl.deleteTexture(texture);
    for (const shader of shaders) gl.deleteShader(shader);
    gl.deleteProgram(program);
  };
  const fail = () => {
    destroy();
    onFail();
  };

  /** The lit screen under the pointer, or -1. Links, controls and words come first. */
  const pick = (event: MouseEvent) => {
    const over =
      event.target instanceof Element &&
      event.target.closest('a, button, input, dialog, h1, h2, h3, p');
    if (!view || !ready || over) return -1;
    const found = screenAt(event.clientX, event.clientY, screens, view, width, height, tall);
    return found >= 0 && screens[found]!.light > 0.1 ? found : -1;
  };

  window.addEventListener(
    'scroll',
    () => {
      taken = true;
      wake();
    },
    { passive: true, signal },
  );
  window.addEventListener('resize', measure, { signal });
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      taken = true;
      pointer.x = (event.clientX / width) * 2 - 1;
      pointer.y = (event.clientY / height) * 2 - 1;
      const next = pick(event);
      if (next !== hovered) {
        hovered = next;
        document.documentElement.style.setProperty('--room-cursor', next < 0 ? 'auto' : 'pointer');
      }
      wake();
    },
    { passive: true, signal },
  );
  // A click on a screen walks to it; on the one being read, it opens the project.
  window.addEventListener(
    'click',
    (event) => {
      if (window.getSelection()?.isCollapsed === false) return;
      const found = pick(event);
      const station = stops.findIndex((stop) => stop.kind === 'screen' && stop.index === found);
      if (station < 0) return;
      const { element } = holds.find((hold) => hold.index === station)!;
      if (element.hasAttribute('data-near')) element.querySelector('a')?.click();
      else window.scrollTo({ top: marks[station]!, behavior: 'smooth' });
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      fail();
    },
    { signal },
  );
  // Fonts, images and an opened disclosure all move the stations.
  const observer = new ResizeObserver(() => linked && measure());
  observer.observe(document.body);
  const themes = new MutationObserver(wake);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  waitForLink();
  return { destroy };
}
