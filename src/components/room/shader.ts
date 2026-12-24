// The room, drawn per pixel: a dark wall, a polished floor, and the screens as the only light in it.
// Colours are squared on the way in and rooted on the way out, a cheap stand-in for linear light.

export const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

/** `count` screens, back to front; each has its own picture, so the count is fixed when it is built. */
export function fragment(count: number): string {
  const each = Array.from({ length: count }, (_, i) => i);
  return `#version 300 es
precision highp float;
#define N ${count}
out vec4 colour;
uniform vec2 size;
uniform vec3 eye, right, up, ahead, wall;
uniform float lens, focus, day, seed, tall;
uniform vec3 at[N];
uniform vec2 facing[N];
uniform float light[N];
uniform vec3 tint[N];
${each.map((i) => `uniform sampler2D shot${i};`).join('\n')}
const vec2 HALF_SIZE = vec2(1.6, 1.);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
vec3 shot(int i, vec2 uv, float level) {
  uv.y = 1. - uv.y;
  vec3 c = vec3(0);
  ${each.map((i) => `${i ? 'else ' : ''}if (i == ${i}) c = textureLod(shot${i}, uv, level).rgb;`).join('\n  ')}
  return c * c;
}
float edge(vec2 p) {
  const float corner = .05;
  vec2 q = abs(p) - HALF_SIZE + corner;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner;
}
// How far along the ray screen i is, and where on it the ray lands.
float meet(vec3 from, vec3 ray, int i, out vec2 p) {
  vec3 normal = vec3(facing[i].x, 0, facing[i].y);
  float slope = dot(ray, normal);
  p = vec2(9.);
  if (slope > -.001) return -1.;
  float t = dot(at[i] - from, normal) / slope;
  vec3 hit = from + ray * t - at[i];
  p = vec2(dot(hit, vec3(facing[i].y, 0, -facing[i].x)), hit.y);
  return t;
}

void main() {
  vec2 s = (gl_FragCoord.xy * 2. - size) / size.y;
  vec3 ray = normalize(right * s.x + up * s.y + ahead * lens);
  float pixel = 1. / (size.y * lens * .5);
  vec3 c = wall * mix(.84 + .4 * exp(-abs(ray.y) * 7.), .97 + .06 * exp(-abs(ray.y) * 5.), day);
  float ground = -1.;

  // The glow each screen leaves in the air around it.
  for (int i = 0; i < N; i++) {
    vec3 v = at[i] - eye;
    float b = max(dot(v, ray), 0.);
    vec3 q = v - ray * b;
    c += tint[i] * light[i] * .05 * (1. - day * .7) / (1. + dot(q, q) * .9) * exp(-b * .05);
  }

  if (ray.y < -.0005) {
    ground = -eye.y / ray.y;
    vec3 p = eye + ray * ground;
    float worn = noise(p.xz * 2.2) * .6 + noise(p.xz * 9.) * .4;
    vec3 normal = normalize(vec3((noise(p.xz * 6.) - .5) * .012, 1., (noise(p.xz * 6. + 9.) - .5) * .012));
    vec3 bounce = reflect(ray, normal);
    float gloss = .1 + .75 * pow(1. - max(-ray.y, 0.), 4.);
    vec3 pool = vec3(0), mirror = vec3(0);
    float covered = 0., under = 0.;
    for (int i = 0; i < N; i++) {
      if (light[i] < .01) continue;
      vec3 to = at[i] - p;
      float d2 = dot(to, to);
      vec3 n = vec3(facing[i].x, 0, facing[i].y);
      float aside = max(abs(dot(to.xz, vec2(facing[i].y, -facing[i].x))) - HALF_SIZE.x, 0.);
      float off = dot(to.xz, facing[i]);
      under += light[i] * exp(-(aside * aside + off * off) * 3.);
      pool += tint[i] * light[i] * max(dot(n, -to) / sqrt(d2), 0.) * (to.y / sqrt(d2)) * .42 / (1. + d2 * .32);
      // Five rays spread up and down: a floor that is polished, not a mirror.
      for (int j = 0; j < 5; j++) {
        float spread = (float(j) + hash(gl_FragCoord.xy + float(j) * 17.)) / 5. - .5;
        vec2 u;
        float t = meet(p, normalize(bounce + vec3(spread * .012, spread * .11, 0)), i, u);
        if (t <= 0.) continue;
        float soft = .02 + t * .035;
        float a = smoothstep(soft, -soft, edge(u)) * exp(-t * .24) * light[i] / 5.;
        mirror += shot(i, u / HALF_SIZE * .5 + .5, clamp(2.6 + log2(1. + t * 2.4), 0., 8.)) * a;
        covered += a;
      }
    }
    float strength = gloss * (.55 + .5 * worn);
    // On a tall window the words stand on the floor: at night it shines half as much there, so they read.
    vec3 dark = wall * .4 + (pool + mirror * strength) * (1. - .5 * tall);
    vec3 lit = wall * (.86 + .05 * worn) * (1. - covered * strength * .9) * (1. - .3 * min(under, 1.)) + pool * .2 + mirror * strength * .9;
    c = mix(mix(dark, lit, day), c, 1. - exp(-ground * .045));
  }

  for (int i = 0; i < N; i++) {
    if (light[i] < .004) continue;
    vec2 u;
    float t = meet(eye, ray, i, u);
    if (t < .2 || (ground > 0. && t > ground)) continue;
    // With the lights on, a screen shades the air just around it, so a white one keeps its outline.
    float rim = edge(u);
    c *= 1. - day * .26 * light[i] * exp(-max(rim, 0.) * 7.);
    float blur = clamp(abs(t - focus) / t * .055 - .004, 0., .09);
    float soft = pixel * t * .9 + blur * .8;
    float a = smoothstep(soft, -soft, rim);
    if (a <= 0.) continue;
    float level = max(0., log2(max(pixel * t, blur * .55) * 400.));
    vec2 uv = u / HALF_SIZE * .5 + .5;
    vec3 k = shot(i, uv, level);
    if (blur > .012) {
      float z = blur * .3;
      k = (k + shot(i, uv + vec2(z, z * .6), level) + shot(i, uv + vec2(-z, z * .6), level)
        + shot(i, uv + vec2(z * .6, -z), level) + shot(i, uv - vec2(z * .6, z), level)) / 5.;
    }
    // It switches on from its middle line outward.
    k *= light[i] * smoothstep(0., .25, light[i] * 1.3 - abs(u.y) * .3) * .9;
    // In the dark its edge catches a little light, so a dark one keeps its outline too.
    k += (1. - day) * .035 * light[i] * smoothstep(-.03, -.004, rim);
    // A dim one is see-through rather than black. Distance takes a little of its colour, much less by day: a bright wall would wash the colours out.
    c = mix(c, mix(wall * .8, k, exp(-t * mix(.012, .003, day))), a * smoothstep(0., .5, light[i]));
  }

  c = c / (1. + max(c - .75, 0.) * .5);
  c = sqrt(max(c, 0.));
  vec2 v = gl_FragCoord.xy / size - .5;
  c *= 1. - dot(v, v) * mix(.28, .1, day);
  // A trace of noise, so the dark gradients never band.
  c += (hash(gl_FragCoord.xy + seed) - .5) * .016;
  colour = vec4(c, 1.);
}`;
}
