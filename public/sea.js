// The ship scene: a 3D two-masted ship on a moving sea at dusk. All of it is made here from numbers; there are no model or picture files.
const TAU = Math.PI * 2, U = 172;
export const SEA = -0.52; // height of the water
export const SUN = [0.56, 0.5, 0.66];
// The ship is laid out on a side plan measured from the reference picture, then given depth.
const plan = (x, y, z = 0) => [(x - 297) / U, (327 - y) / U, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, lerp = (a, b, t) => add(a, sub(b, a), t);
export const MAT = { sail: 0, wood: 1, hull: 2, stars: 3, pennant: 4, blue: 5, rope: 6, lamp: 7, deck: 8, gull: 9, furled: 10 };

let built = null;
/** Triangles, 10 numbers per corner: place, direction it faces, position on the cloth, material, and how far it may move in the wind. */
export function shipMesh() {
  if (built) return built;
  const out = [], corner = (p, n, u, v, mat, give) => out.push(...p, ...n, u, v, mat, give);
  // A bent sheet described by a function of (u, v)
  const sheet = (at, nu, nv, mat, give = () => 0) => {
    const e = 0.004, face = (u, v) => unit(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v - e), at(u, v + e)))), P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; P.push([at(u, v), face(Math.min(1 - e, Math.max(e, u)), Math.min(1 - e, Math.max(e, v))), u, v, mat, give(u, v)]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; for (const k of [a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2]) corner(...P[k]); }
  };
  const pole = (a, b, r0, r1 = r0, mat = MAT.wood, sides = 8) => {
    const dir = unit(sub(b, a)), side = unit(cross(dir, Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, dir), ring = (i) => { const t = (i / sides) * TAU, c = Math.cos(t), s = Math.sin(t); return side.map((v, k) => v * c + up[k] * s); };
    for (let i = 0; i < sides; i++) { const m = ring(i), n = ring(i + 1), q = [[add(a, m, r0), m, i / sides, 0], [add(b, m, r1), m, i / sides, 1], [add(a, n, r0), n, (i + 1) / sides, 0], [add(b, n, r1), n, (i + 1) / sides, 1]]; for (const k of [0, 1, 2, 2, 1, 3]) corner(...q[k], mat, 0); }
  };
  const rope = (a, b, sag = 0, r = 0.0019) => { const n = sag ? 8 : 1; let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = lerp(a, b, t); q[1] -= Math.sin(t * Math.PI) * sag; pole(p, q, r, r, MAT.rope, 3); p = q; } };
  const box = ([x, y, z], [w, h, d], mat) => { for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [1, -1]) { const S = [w, h, d], c = [x, y, z].map((v, k) => v + n[k] * s * S[k]), P = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => c.map((v, k) => v + (a[k] * i + b[k] * j) * S[k])); for (const k of [0, 1, 2, 2, 1, 3]) corner(P[k], n.map((v) => v * s), k % 2, k >> 1, mat, 0); } };

  // Sails: four corners, how far they belly toward us, and how the cut edges curve
  const sail = ([a, b, c, d], belly, { arch = 0, lee = 0, slack = 0.45 } = {}) => {
    const A = plan(...a), B = plan(...b), C = plan(...c), D = plan(...d);
    sheet((u, v) => {
      const p = lerp(lerp(A, B, u), lerp(D, C, u), v), across = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.75, down = Math.sin(Math.PI * Math.min(1, Math.max(0, v)) ** 0.8) * 0.8 + 0.2 * v * (1 - v) * 4, puff = across * down;
      return [p[0] + puff * belly * 0.32 + Math.sin(Math.PI * v) * lee * u, p[1] + across * v ** 3 * arch - puff * belly * 0.06 - across * (1 - v) ** 4 * 0.012, p[2] + puff * belly + across * v ** 2 * belly * 0.18];
    }, 30, 26, MAT.sail, (u, v) => Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * slack + (1 - Math.abs(2 * u - 1)) * v ** 4 * 0.5);
  };
  const main = (y, z = 0) => plan(195 + ((y - 128) / 172) * 46, y, z), fore = (y, z = 0) => plan(260 + ((y - 130) / 175) * 47, y, z);
  // Lower mast, then a thinner topmast joined just above the crosstrees
  for (const [m, low, join, top] of [[main, 322, 214, 124], [fore, 322, 210, 126]]) { pole(m(low), m(join - 6), 0.0125, 0.0095); pole(m(join + 8, 0.006), m(top, 0.004), 0.0074, 0.0028); box(m(join), [0.026, 0.0035, 0.034], MAT.wood); pole(m(join - 6, -0.04), m(join - 6, 0.04), 0.0028); }

  sail([[193, 193, -0.07], [243, 189, 0.06], [247, 222, 0.08], [183, 237, -0.09]], 0.13, { arch: 0.03 });
  sail([[186, 239, 0.012], [221, 227, 0.012], [241, 300, 0.012], [157, 315, 0.03]], 0.15, { lee: 0.02 });
  sail([[251, 190, -0.08], [308, 182, 0.08], [337, 213, 0.11], [245, 229, -0.1]], 0.17, { arch: 0.035 });
  sail([[249, 229, 0.015], [286, 221, 0.015], [306, 306, 0.015], [238, 313, 0.04]], 0.17, { lee: 0.02 });
  sail([[289, 222, 0.004], [293, 221, 0.004], [347, 301, 0.004], [313, 307, 0.03]], 0.1);
  sail([[303, 222, 0.002], [307, 221, 0.002], [412, 286, 0.002], [351, 304, 0.03]], 0.125);

  // Yards, gaffs and booms
  for (const [a, b, r] of [[[189, 194, -0.09], [248, 188, 0.08], 0.0048], [[178, 239, -0.1], [252, 221, 0.1], 0.0058], [[246, 191, -0.1], [314, 181, 0.1], 0.0052], [[239, 231, -0.12], [345, 211, 0.13], 0.0062], [[152, 317, 0.03], [242, 303, 0.012], 0.0062], [[234, 315, 0.04], [308, 308, 0.014], 0.0052], [[176, 233, 0.01], [224, 222, 0.012], 0.0046]]) { const p = plan(...a), q = plan(...b), m = lerp(p, q, 0.5); pole(p, m, r * 0.55, r); pole(m, q, r, r * 0.55); }
  pole(plan(338, 312), plan(396, 291.5), 0.0105, 0.008); pole(plan(388, 293.5, 0.005), plan(443, 275, 0.005), 0.0066, 0.0032);
  // The rolled-up top sails, tied to their yards
  for (const [m, x0, x1, y0, y1] of [[main, 190, 226, 167, 172], [fore, 253, 291, 167, 174]]) {
    const a = plan(x0, y0, -0.045), b = plan(x1, y1, 0.05); pole(add(a, sub(b, a), -0.05), add(b, sub(b, a), 0.05), 0.004);
    sheet((u, v) => { const t = v * TAU, lump = 0.55 + 0.45 * Math.abs(Math.sin(u * Math.PI * 4.5 + 0.4)), r = (0.007 + 0.021 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6 * lump) * (1 + 0.12 * Math.sin(t * 3 + u * 19)); const p = lerp(a, b, u); return [p[0] - Math.cos(t) * r * 0.25, p[1] - 0.012 + Math.sin(t) * r, p[2] + Math.cos(t) * r]; }, 44, 14, MAT.furled);
  }

  // Hull: ribs from stern to bow, each running from the rail down to below the water
  const rail = (t) => 0.056 + 0.052 * t ** 1.7 + 0.022 * (1 - t) ** 3, beam = (t) => 0.098 * (t < 0.35 ? 0.72 + 0.28 * Math.sin((t / 0.35) * Math.PI / 2) : t < 0.6 ? 1 : Math.max(0.02, 1 - ((t - 0.6) / 0.4) ** 2.1)), rib = (t, s, side) => { const top = rail(t), y = top - s * (top + 0.085), k = Math.max(0, 1 - s ** 3.2) ** 0.55; return [plan(173, 0)[0] + t * 1.045 + Math.max(0, (t - 0.72) / 0.28) ** 2 * (y + 0.06) * 0.42 - (1 - t) ** 8 * (y + 0.085) * 0.32, y, side * beam(t) * (0.93 + 0.07 * Math.sin(s * Math.PI)) * k]; };
  for (const side of [1, -1]) sheet((u, v) => (side > 0 ? rib(u, v, 1) : rib(1 - u, v, -1)), 72, 18, MAT.hull);
  sheet((u, v) => rib(0, v, 1 - 2 * u).map((q, k) => (k === 2 ? rib(0, v, 1)[2] * (2 * u - 1) : q)), 10, 14, MAT.hull);
  sheet((u, v) => { const p = rib(u, 0, 1); return [p[0], p[1] - 0.017 + 0.004 * (1 - (2 * v - 1) ** 2), p[2] * (1 - 2 * v) * 0.95]; }, 40, 4, MAT.deck);
  // Rail with posts, and the raised pale moulding along the side
  for (const side of [1, -1]) for (let i = 0; i < 44; i++) { const p = rib(i / 44, 0, side), q = rib((i + 1) / 44, 0, side); pole(add(p, [0, 0.016, 0]), add(q, [0, 0.016, 0]), 0.0024, 0.0024, MAT.wood, 5); pole(p, add(p, [0, 0.016, 0]), 0.0013, 0.0013, MAT.wood, 4); }
  // Deck: cabins, hatch, wheel, boat, crew, lamps
  const floor = (x) => rail((x - 173) / 180) - 0.012; for (const [x, w, h, d] of [[205, 0.05, 0.016, 0.034], [262, 0.036, 0.011, 0.03], [322, 0.02, 0.012, 0.024]]) { const p = plan(x, 0); box([p[0], floor(x) + h, 0], [w, h, d], MAT.wood); box([p[0], floor(x) + h * 2, 0], [w * 1.08, 0.002, d * 1.1], MAT.deck); }
  for (const [x, z] of [[184, 0.02], [228, 0.05], [236, -0.03], [277, 0.055], [296, 0.04], [334, 0.02], [340, -0.01]]) { const p = [plan(x, 0)[0], floor(x), z]; pole(p, add(p, [0.001, 0.02, 0]), 0.0042, 0.0034, MAT.rope, 6); pole(add(p, [0.001, 0.0205, 0]), add(p, [0.001, 0.027, 0]), 0.0026, 0.0026, MAT.furled, 6); }
  for (const [x, y, z] of [[173, 309, 0.05], [173, 309, -0.05], [345, 300, 0.01]]) { const p = plan(x, y, z); pole(add(p, [0, -0.02, 0]), p, 0.0016); pole(p, add(p, [0, 0.013, 0]), 0.0055, 0.0045, MAT.lamp, 7); }

  // Standing rigging: shrouds with rope ladders on the far side (the full sails hide the near ones), stays fore and aft, and the lines that work the sails
  for (const [m, x] of [[main, 236], [fore, 301]]) for (const side of [-1]) {
    const foot = (k) => { const X = x - 10 + k * 4.4, p = rib((X - 173) / 180, 0.05, side); return [p[0], p[1] + 0.012, p[2] * 1.03]; }, head = (k) => m(214, side * 0.012).map((v, i) => v + (i === 0 ? k * 0.0015 : 0));
    for (let k = 0; k < 5; k++) rope(foot(k), head(k), 0, 0.0011);
    for (let s = 0.06; s < 0.94; s += 0.047) rope(lerp(foot(0), head(0), s), lerp(foot(4), head(4), s), 0, 0.0006);
    for (const k of [0, 2, 4]) rope(m(209, side * 0.034), m(140, side * 0.003), 0, 0.0012);
  }
  const tip = plan(441, 276, 0.005), nose = plan(396, 291.5);
  for (const [a, b, sag, r] of [[fore(130), tip, 0.004], [fore(168), tip, 0.004], [fore(212), nose, 0], [fore(219), plan(412, 286), 0], [fore(219), plan(347, 301), 0], [main(129), fore(168), 0.01], [main(168), fore(212), 0.008], [main(212), plan(304, 308), 0], [main(127), plan(152, 317, 0.03), 0.012], [plan(176, 233, 0.01), main(168), 0], [tip, plan(352, 318), 0], [nose, plan(352, 322), 0],
    [plan(189, 194, -0.09), plan(178, 239, -0.1), 0.01], [plan(248, 188, 0.08), plan(252, 221, 0.1), 0.008], [plan(246, 191, -0.1), plan(239, 231, -0.12), 0.01], [plan(314, 181, 0.1), plan(345, 211, 0.13), 0.008], [plan(239, 231, -0.12), plan(215, 312, -0.08), 0.02], [plan(178, 239, -0.1), plan(178, 310, -0.06), 0.02],
    [plan(157, 315, 0.03), plan(178, 312, 0.04), 0.006], [plan(351, 304, 0.03), plan(330, 311, 0.08), 0.004], [plan(313, 307, 0.03), plan(300, 313, 0.08), 0.004], [plan(248, 188, 0.08), main(172), 0], [plan(189, 194, -0.09), main(172), 0], [plan(314, 181, 0.1), fore(160), 0], [plan(246, 191, -0.1), fore(160), 0], [plan(345, 211, 0.13), fore(196), 0], [plan(239, 231, -0.12), fore(196), 0]]) rope(a, b, sag, r);

  // Flags. The far end of each moves most.
  const flag = (a, w, h, mat, droop = 0) => { const p = plan(...a); sheet((u, v) => [p[0] + u * w, p[1] - v * h * (1 - (mat === MAT.pennant ? 0.45 * u : 0)) - u * u * droop, p[2]], 18, 6, mat, (u) => u); };
  flag([195.5, 127], 0.2, 0.05, MAT.pennant, 0.035); flag([260.5, 128], 0.085, 0.062, MAT.blue, 0.025); flag([407, 262, 0.004], 0.2, 0.058, MAT.pennant, 0.075); rope(plan(407, 262, 0.004), plan(409, 287), 0, 0.0024);
  const [fx, fy] = plan(166, 205); sheet((u, v) => [fx - 0.02 + u * 0.15 + v * 0.045, fy - u * 0.045 - v * 0.15 - u * v * 0.02, 0.02], 18, 12, MAT.stars, (u) => u * 0.8);
  // Gulls: two bent wings each. The graphics card moves them.
  for (let i = 0; i < 5; i++) for (const side of [1, -1]) sheet((u, v) => [(v - 0.5) * 0.03 * (1 - 0.75 * u) - u * u * 0.014, 0, side * u * 0.062], 5, 2, MAT.gull, (u) => i + u * 0.9);
  return (built = new Float32Array(out));
}

const NOISE = `precision highp float;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
// Rounded heaps, for clouds
float cells(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 1.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 7.7)); d = min(d, length(g + o - f)); } return 1. - d; }
float heap(vec2 p) { p += (vec2(noise(p * 1.7), noise(p * 1.7 + 5.)) - .5) * .5; return cells(p) * .55 + cells(p * 2.1 + 3.) * .28 + cells(p * 4.3) * .17; }
const vec3 SUN = vec3(${SUN.map((v) => (v / Math.hypot(...SUN)).toFixed(4))}), WARM = vec3(1.12, .93, .72), HORIZON = vec3(.36, .38, .455);
`;
// Shared camera: the same one the dots use, so they land exactly on the ship. w carries distance.
const CAMERA = `uniform vec2 o, R; uniform vec4 rot; uniform float S, k, t, storm, fade;
vec4 place(vec3 p) {
  float X = p.x * rot.x - p.z * rot.y, Z = p.x * rot.y + p.z * rot.x, w = 1. - (p.y * rot.w + Z * rot.z) * k;
  return vec4((o.x / R.x * 2. - 1.) * w + X * S / R.x * 2., (1. - o.y / R.y * 2.) * w + (p.y * rot.z - Z * rot.w) * S / R.y * 2., 1.0053 * w - .1203, w);
}
vec3 eye() { float Z = rot.z / k; return vec3(Z * rot.y, rot.w / k, Z * rot.x); }
`;
// A film-like finish, slightly darker at the edges, with the faint weave of a canvas
const FINISH = `
vec3 finish(vec3 c) { c = clamp(c, 0., 1.); vec2 q = gl_FragCoord.xy / (R * D) - .5; c *= 1. - dot(q, q) * .5; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.12); c = c * c * (3. - 2. * c) * .35 + c * .65; return (c + (hash(gl_FragCoord.xy) - .5) * .022) * fade; }
`;
const WAVES = `
// Rolling swell with narrow crests. Gives height, and the slope in x and z.
vec3 wave(vec2 p, vec2 dir, float len, float high, float speed, float sharp) { float f = 6.2832 / len, a = dot(dir, p) * f + t * speed, s = sin(a) * .5 + .5, q = pow(s, sharp); return vec3(high * (2. * q - .72), high * sharp * pow(max(s, .0001), sharp - 1.) * cos(a) * f * dir); }
uniform vec4 fleet[6];
vec3 swell(vec2 p) {
  float calm = 1.; for (int i = 0; i < 6; i++) if (fleet[i].z > 0.) { vec2 d = (p - fleet[i].xy) / fleet[i].z - vec2(-.18, .12); calm *= 1. - .74 * exp(-dot(d * vec2(1.15, 1.9), d * vec2(1.15, 1.9))); }
  p += vec2(noise(p * .7) - .5, noise(p * .7 + 9.) - .5) * .55;
  return calm * (wave(p, vec2(.94, .34), 1.42, .031, 1.15, 2.1) + wave(p, vec2(.62, -.78), .93, .027, -1.4, 2.4) + wave(p, vec2(-.33, .94), .81, .02, 1.7, 2.2) + wave(p, vec2(.99, -.12), .52, .016, 2.1, 2.6) + wave(p, vec2(.5, .86), .37, .0105, -2.6, 2.6)) * storm;
}
`;
const SHIP_VERT = `${NOISE}${CAMERA}
attribute vec3 p, n; attribute vec4 m; uniform vec4 ship; uniform float phase;
varying vec3 N, L, P; varying vec3 uv; varying float far;
void main() {
  vec3 q = p, v = n; float mat = m.z, give = m.w;
  if (mat < .5) q.z += give * (sin(t * 1.7 + p.x * 7. + p.y * 5.) * .008 + sin(t * 4.3 + p.y * 21.) * .0018);
  else if (mat > 2.5 && mat < 5.5) { float a = t * 6.5 - give * 7. + p.y * 9. + p.x * 2.; q.z += sin(a) * .024 * give; q.y += sin(a * .8 + 1.) * .012 * give; v = normalize(v + vec3(-cos(a) * .85 * give, 0., 0.)); }
  L = q; uv = m.xyz;
  if (mat > 8.5 && mat < 9.5) {
    float i = floor(give), w = fract(give), a = t * (.16 + i * .021) + i * 1.9, flap = sin(t * (6. + i * .7) + i) * smoothstep(-.3, .6, sin(t * .5 + i * 2.));
    q = vec3(p.x, w * (.012 + flap * .042), p.z) * (.62 + .1 * i); vec3 c = vec3(cos(a) * (.95 + .16 * i), .62 + .11 * sin(i * 2.3) + .05 * sin(t * .4 + i), sin(a) * .7 - .25);
    float h = -a; q = vec3(q.x * cos(h) - q.z * sin(h), q.y, q.x * sin(h) + q.z * cos(h)) + c; v = vec3(0., 1., 0.);
  } else {
    float r = sin(t * .9 + phase) * .04, c = cos(r), s = sin(r);
    q = vec3(q.x * c - q.y * s, q.x * s + q.y * c + sin(t * 1.3 + phase) * .014 + .022, q.z); v = vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
  }
  P = q * ship.z + vec3(ship.x, ${SEA}, ship.y); N = v; gl_Position = place(P); far = gl_Position.w;
}`;
const SHIP_FRAG = `${NOISE}uniform vec2 R; uniform float D, fade, haze, t; uniform sampler2D shade; uniform mat4 light; uniform vec3 at;
varying vec3 N, L, P; varying vec3 uv; varying float far;${FINISH}
float lit(vec3 p, float bias) { vec3 q = (light * vec4(p, 1.)).xyz * .5 + .5; float s = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec4 c = texture2D(shade, q.xy + vec2(i, j) * .0014); s += step(q.z - bias, dot(c, vec4(1., 1. / 255., 1. / 65025., 0.))); } return s / 9.; }
void main() {
  float mat = floor(uv.z + .5); vec3 V = normalize(at - P), n = normalize(N); if (dot(n, V) < 0.) n = -n;
  vec3 base; float shine = 0., thin = 0., glow = 0.;
  if (mat < .5) {
    // Cloth: sewn panels, a reef band with its ties, rope around the edge, folds pulled out from the corners, old stains
    float strip = uv.x * 9., seam = smoothstep(.055, .0, abs(fract(strip) - .5) - .0) , hem = min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y));
    float fold = 0.; for (int i = 0; i < 4; i++) { vec2 c = vec2(i == 1 || i == 2 ? 1. : 0., i > 1 ? 1. : 0.), d = uv.xy - c; fold += sin(atan(d.y, d.x) * 34. + noise(d * 5.) * 3.) * exp(-length(d) * 4.2); }
    float stain = fbm(vec2(uv.x * 3.2 + L.x * 3., uv.y * 2.6 + L.x)), weave = noise(uv.xy * vec2(260., 240.));
    n = normalize(n + vec3(fold * .075 + (fract(strip) - .5) * .06, (fbm(uv.xy * vec2(3., 5.) + L.xy * 3.) - .5) * .22, 0.));
    base = mix(vec3(.86, .81, .73), vec3(1., .965, .89), smoothstep(.25, .7, stain)) * (.96 + .06 * weave) * (1. - seam * .1);
    base *= 1. - .3 * smoothstep(.016, .004, hem); base *= mix(.78, 1., smoothstep(0., .1, uv.y)) * mix(.84, 1., smoothstep(0., .12, uv.x));
    for (int i = 0; i < 2; i++) { float b = abs(uv.y - .74 - float(i) * .11); base *= 1. - .14 * smoothstep(.009, .003, b); base *= 1. - .22 * smoothstep(.1, .05, abs(fract(uv.x * 14.) - .5)) * step(b, .02); }
    thin = .5;
  } else if (mat < 1.5) { base = mix(vec3(.2, .115, .06), vec3(.5, .315, .175), noise(vec2(L.x * 40. + L.y * 14., uv.x * 9.)) * .7 + .15); shine = .3; }
  else if (mat < 2.5) {
    float up = 1. - uv.y, plank = smoothstep(.12, .0, abs(fract(uv.y * 17.) - .5) - .38), age = fbm(vec2(L.x * 22., L.y * 70.));
    base = mix(vec3(.026, .026, .032), vec3(.1, .085, .075), age) * (1. - .4 * plank); shine = .85;
    base = mix(base, mix(vec3(.62, .53, .39), vec3(.93, .86, .7), age), smoothstep(.012, .004, abs(uv.y - .185) - .03) * .92);
    base = mix(base, vec3(.42, .25, .12), smoothstep(.05, .03, uv.y)); base = mix(base, vec3(.26, .13, .075), smoothstep(.68, .72, uv.y) * .9);
    float port = step(abs(fract(uv.x * 13.) - .5), .13) * step(abs(uv.y - .185), .034) * step(.12, uv.x) * step(uv.x, .86); base = mix(base, vec3(.03), port); glow = port * .8;
  } else if (mat < 3.5) {
    float stripe = step(.5, fract(uv.y * 6.5)); base = mix(vec3(.93, .9, .84), vec3(.66, .12, .13), stripe);
    if (uv.x < .43 && uv.y < .54) { vec2 s = fract(vec2(uv.x / .43 * 5., uv.y / .54 * 4.)) - .5; base = mix(vec3(.94), vec3(.1, .17, .4), smoothstep(.16, .24, length(s))); } thin = .5;
  } else if (mat < 4.5) { base = vec3(.95, .93, .9); base = mix(base, vec3(.55, .62, .74), smoothstep(.35, 1., uv.y) * .55); thin = .6; }
  else if (mat < 5.5) { base = vec3(.13, .28, .55); thin = .5; } else if (mat < 6.5) base = vec3(.15, .12, .1);
  else if (mat < 7.5) { base = vec3(.6, .4, .15); glow = 2.4; } else if (mat < 8.5) base = vec3(.43, .32, .21) * (.8 + .3 * noise(vec2(L.x * 9., L.z * 190.)));
  else if (mat < 9.5) base = vec3(.93, .92, .9); else { base = vec3(.93, .88, .79) * (.72 + .4 * noise(vec2(uv.x * 40., uv.y * 9.))); thin = .15; }
  float face = dot(n, SUN), sun = mat > 8.5 && mat < 9.5 ? 1. : lit(L, mat < .5 ? .03 : .008); if (mat < .5) sun = mix(.5, 1., sun);
  vec3 sky = mix(vec3(.2, .225, .255), vec3(.5, .485, .55), n.y * .5 + .5) + vec3(.2, .11, .05) * max(0., n.x) * .55;
  vec3 c = base * (sky + WARM * .84 * max(face, 0.) * sun + WARM * vec3(1., .82, .6) * thin * max(-face, 0.) * .62 + thin * .05);
  c += WARM * shine * pow(max(dot(n, normalize(SUN + V)), 0.), 46.) * .55 * sun + shine * vec3(.3, .3, .37) * pow(1. - max(dot(n, V), 0.), 4.) * .4;
  if (mat > 1.5 && mat < 2.5) c = mix(c, c * .55 + vec3(.05, .07, .08), smoothstep(.035, -.005, L.y + .01 * noise(vec2(L.x * 40., t))));
  c += vec3(1., .62, .25) * glow * (.55 + .08 * sin(t * 9. + L.x * 60.));
  gl_FragColor = vec4(finish(mix(c, HORIZON + vec3(.05, .03, .0), haze)), 1.);
}`;
const SHADE_VERT = 'precision highp float; attribute vec3 p; attribute vec4 m; uniform mat4 light; varying float z; void main() { gl_Position = light * vec4(p, 1.); if (m.z > 8.5 && m.z < 9.5) gl_Position = vec4(9.); z = gl_Position.z * .5 + .5; }';
const SHADE_FRAG = 'precision highp float; varying float z; void main() { vec3 c = fract(z * vec3(1., 255., 65025.)); gl_FragColor = vec4(c - c.yzz * vec3(1. / 255., 1. / 255., 0.), 1.); }';

const SKY_VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, .9999, 1.); }';
const SKY_FRAG = `${NOISE}uniform vec2 o, R; uniform vec4 rot; uniform float S, k, t, D, fade;${FINISH}
void main() {
  vec2 q = vec2(gl_FragCoord.x / D - o.x, gl_FragCoord.y / D - (R.y - o.y)) / S; float Z = -q.y * rot.w - rot.z / k, h = q.y * rot.z - rot.w / k, X = q.x;
  vec2 g = vec2(X * rot.x + Z * rot.y, -X * rot.y + Z * rot.x); float e = h / length(g), a = atan(g.x, -g.y);
  // Bottom to top: blue storm haze, lit cloud, warm grey, then pale violet
  vec3 c = mix(HORIZON, vec3(.40, .42, .50), smoothstep(0., .04, e)); c = mix(c, vec3(.70, .62, .57), smoothstep(.03, .085, e)); c = mix(c, vec3(.63, .595, .60), smoothstep(.08, .15, e)); c = mix(c, vec3(.56, .53, .61), smoothstep(.13, .24, e));
  float drift = t * .0012; vec2 v = vec2(a + drift, e);
  // Soft brushed veil, then big pale clouds at the top of the picture
  float veil = fbm(v * vec2(5., 17.) + fbm(v * vec2(9., 24.)) * .9); c = mix(c, mix(vec3(.47, .455, .53), vec3(.78, .71, .69), smoothstep(.3, .66, veil)), smoothstep(.05, .13, e) * .42);
  float high = fbm(v * vec2(8., 15.) + 3.7) + (e - .19) * 3.2; c = mix(c, mix(vec3(.70, .63, .69), vec3(.95, .87, .87), smoothstep(.45, .75, high)), smoothstep(.42, .56, high) * .85);
  // Heaped clouds along the horizon: round heads, lit from the right, sinking into blue haze
  for (int i = 0; i < 3; i++) {
    float n = float(i), size = 21. + n * 7.; vec2 w = vec2(a + drift * (1.5 + n), e) * size + vec2(n * 17.3, n * 5.1);
    float top = .046 - n * .010 + .042 * pow(fbm(vec2(w.x * .23, n * 3.)), 1.6), puff = heap(w), side = heap(w + vec2(.24, .3));
    float edge = top + (puff - .45) * .021 - e, body = smoothstep(-.0012, .0028, edge), sun = clamp(.55 + (puff - side) * 1.5 - (edge - .012) * 9., 0., 1.);
    vec3 tint = mix(mix(vec3(.50, .44, .47), vec3(.86, .67, .53), smoothstep(.1, .55, sun)), vec3(.97, .85, .71), smoothstep(.55, 1., sun));
    c = mix(c, mix(tint, vec3(.41, .42, .50), smoothstep(.012, .046, edge) * .92), body * (.95 - n * .1));
  }
  c = mix(c, HORIZON, smoothstep(.022, -.004, e) * .85); c += vec3(.13, .075, .03) * exp(-pow((e - .07) * 17., 2.));
  gl_FragColor = vec4(finish(c), 1.);
}`;
const SEA_VERT = `${NOISE}${CAMERA}${WAVES}
attribute vec2 p; varying vec3 P; varying float far;
void main() {
  // The grid fans out from the viewer, so near water gets the detail and far water reaches the horizon
  float away = 1.15 * pow(130., p.y), X = p.x * (R.x / S * .62 * away * k + .3), Z = 1. / k - away; vec2 g = vec2(X * rot.x + Z * rot.y, -X * rot.y + Z * rot.x);
  P = vec3(g.x, ${SEA} + swell(g).x * smoothstep(40., 6., away), g.y); gl_Position = place(P); far = away;
}`;
const SEA_FRAG = `${NOISE}uniform vec2 R; uniform float D, fade, t, storm; uniform vec3 at;${FINISH}${WAVES}
varying vec3 P; varying float far;
vec3 above(vec3 d) { float e = max(d.y, 0.); vec3 c = mix(vec3(.46, .45, .49), vec3(.72, .64, .57), smoothstep(.02, .16, e)); return mix(c, vec3(.47, .47, .54), smoothstep(.15, .6, e)) + vec3(.5, .3, .13) * pow(max(dot(d, SUN), 0.), 7.); }
void main() {
  vec3 w = swell(P.xz); float near = smoothstep(26., 3., far), fine = smoothstep(9., 2.5, far), e = .012;
  // Wind chop on top of the swell: ripples stretched across the wind
  vec2 q = P.xz * vec2(5.2, 9.) + w.yz * .8 + vec2(t * .5, t * .22), r = P.xz * vec2(19., 31.) - vec2(t * 1.2, t * -.7);
  float a = fbm(q), ax = fbm(q + vec2(.16, 0.)), az = fbm(q + vec2(0., .16)), b = noise(r), bx = noise(r + vec2(.3, 0.)), bz = noise(r + vec2(0., .3));
  vec2 slope = w.yz * 1.12 + (vec2(ax, az) - a) * 2.9 * near * storm + (vec2(bx, bz) - b) * .34 * fine;
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), V = normalize(at - P); float height = (w.x + .045 * (a - .45)) / (.075 * storm);
  float fres = .03 + .97 * pow(1. - max(dot(n, V), 0.), 4.2), face = max(dot(n, SUN), 0.); vec3 up = reflect(-V, n); up = normalize(vec3(up.x, sqrt(up.y * up.y + .03), up.z));
  // Dark in the troughs, green where light comes through a crest
  vec3 c = mix(vec3(.075, .105, .13), vec3(.245, .295, .295), smoothstep(-.9, .7, height)) + vec3(.25, .245, .17) * smoothstep(.0, 1.3, height) * (.3 + face);
  c = mix(c, above(up), clamp(fres * .8, 0., .72)); c += vec3(.36, .33, .23) * smoothstep(.55, .95, face) * smoothstep(-.4, 1., height) * .7;
  c += vec3(1.1, .86, .58) * pow(max(dot(n, normalize(SUN + V)), 0.), 160.) * .9 * near;
  // Foam: broken caps on the crests, streaks running down behind them
  float lace = fbm(P.xz * vec2(17., 24.) + vec2(t * .35, 0.) + a * 2.), cap = smoothstep(.4, 1.1, height + (lace - .5) * 1.7), streak = smoothstep(.6, .74, fbm(P.xz * vec2(3.2, 15.) + vec2(t * .16, a))) * smoothstep(-.4, .7, height) * .55, foam = cap * smoothstep(.36, .62, lace) + streak;
  for (int i = 0; i < 6; i++) {
    vec4 s = fleet[i]; if (s.z <= 0.) continue; vec2 d = (P.xz - s.xy) / s.z; if (abs(d.x) > 3. || abs(d.y) > 1.2) continue;
    // White water along the hull, a bow wave, a wake behind, and the ship's own dark reflection
    float along = clamp((d.x + .72) / 1.06, 0., 1.), wide = .1 * (1. - pow(max(0., (along - .6) / .4), 2.)), off = abs(d.y) - wide, inside = step(-.74, d.x) * step(d.x, .4);
    foam += inside * smoothstep(.055, -.01, off + (lace - .5) * .07) * 1.1; foam += smoothstep(.13, .0, length((d - vec2(.36, 0.)) * vec2(1., .8)) + (lace - .5) * .12);
    float back = -.68 - d.x, trail = abs(abs(d.y) - .055 - back * .16); foam += step(0., back) * exp(-back * 1.3) * (smoothstep(.055, 0., trail + (lace - .5) * .08) * .9 + smoothstep(.09, .0, abs(d.y)) * smoothstep(.42, .66, lace) * .8);
    float below = smoothstep(.02, .1, d.y) * smoothstep(1.1, .12, d.y), rx = d.x + n.x * .35, hull = smoothstep(.62, .5, abs(rx + .18)); c = mix(c, vec3(.025, .035, .045), below * hull * smoothstep(.4, .1, d.y) * .72); c += vec3(.42, .39, .33) * below * smoothstep(.75, .35, abs(rx + .02)) * smoothstep(.16, .42, d.y) * smoothstep(.45, .85, n.z * .5 + a) * .5;
  }
  c = mix(c, vec3(.74, .73, .69) * (.62 + .55 * face) + WARM * .08, clamp(foam, 0., .94) * mix(.35, 1., near));
  c = mix(c, HORIZON, 1. - exp(-max(0., far - 5.) * .062)); gl_FragColor = vec4(finish(c), 1.);
}`;
// Spray thrown up by the bow
const SPRAY_VERT = `${NOISE}${CAMERA}attribute float i; uniform vec4 ship; uniform float D; varying float a;
void main() {
  float r = hash(vec2(i, 1.)), s = hash(vec2(i, 2.)), u = hash(vec2(i, 3.)), life = fract(t * (.55 + .4 * r) + s), beat = .35 + .65 * smoothstep(-.4, .9, sin(t * 1.3 + 1.2 - life * .8)); float side = u > .5 ? 1. : -1.;
  vec3 q = vec3(.37 - life * (.2 + .34 * r), .012 + life * (.16 + .2 * s) * beat - life * life * .3, side * (.012 + life * (.05 + .13 * hash(vec2(i, 4.)))));
  gl_Position = place(q * ship.z + vec3(ship.x, ${SEA}, ship.y)); gl_PointSize = D * S * ship.z * (.006 + .017 * life * r) / gl_Position.w; a = (1. - life) * smoothstep(0., .08, life) * beat * .5;
}`;
const SPRAY_FRAG = 'precision mediump float; varying float a; uniform float fade; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.93, .91, .86) * fade, a * smoothstep(.5, .1, d)); }';

/** One ship close up, with two far off. Each: middle x, distance, size, haze. */
export const VOYAGE = [[0, 0, 1, 0], [-5.4, -11, 1, 0.62], [7.6, -17, 1.05, 0.76]];
export const FLEET = [[-0.35, 0.1, 0.82, 0], [1.5, -1.7, 0.86, 0.13], [-2.5, -2.6, 0.9, 0.22], [3.7, -5.2, 0.95, 0.4], [-0.6, -6.6, 0.95, 0.48], [-6.2, -10, 1, 0.62]];

export function createSea(gl, build, buffer) {
  let ship, shade, sky, sea, spray;
  try { ship = build(SHIP_VERT, SHIP_FRAG); shade = build(SHADE_VERT, SHADE_FRAG); sky = build(SKY_VERT, SKY_FRAG); sea = build(SEA_VERT, SEA_FRAG); spray = build(SPRAY_VERT, SPRAY_FRAG); } catch (e) { console.warn(`The detailed ship can't run here, so it stays as dots. ${e.message}`); return null; }
  const mesh = shipMesh(), count = mesh.length / 10, hull = buffer(mesh), quad = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), drops = buffer(Float32Array.from({ length: 420 }, (_, i) => i));
  const cols = 190, rows = 320, grid = new Float32Array((cols + 1) * (rows + 1) * 2), order = new Uint16Array(cols * rows * 6);
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { grid[k++] = (i / cols) * 2 - 1; grid[k++] = j / rows; }
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; for (const v of [a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1]) order[k++] = v; }
  const water = buffer(grid), faces = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  const feed = (prog, buf, list, stride = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); const on = []; for (const [name, size, skip] of list) { const at = prog.at(name); if (at < 0) continue; gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, skip); on.push(at); } return () => on.forEach((at) => gl.disableVertexAttribArray(at)); };

  // Shadows of the sails and ropes on each other. The sun moves with the ship here, so one picture is enough.
  const z = unit(SUN), x = unit(cross([0, 1, 0], z)), y = cross(z, x), mid = [0.06, 0.56, 0], s = 1 / 0.98, off = (v) => -(v[0] * mid[0] + v[1] * mid[1] + v[2] * mid[2]) * s;
  const light = new Float32Array([x[0] * s, y[0] * s, -z[0] * s, 0, x[1] * s, y[1] * s, -z[1] * s, 0, x[2] * s, y[2] * s, -z[2] * s, 0, off(x), off(y), -off(z), 1]);
  const shadow = gl.createTexture(), frame = gl.createFramebuffer(), depth = gl.createRenderbuffer(), size = 2048;
  gl.bindTexture(gl.TEXTURE_2D, shadow); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadow, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.viewport(0, 0, size, size); gl.clearColor(1, 1, 1, 1); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shade.p); gl.uniformMatrix4fv(shade.u.light, false, light); feed(shade, hull, [['p', 3, 0], ['m', 4, 24]], 40)(); feed(shade, hull, [['p', 3, 0], ['m', 4, 24]], 40); gl.drawArrays(gl.TRIANGLES, 0, count);
  for (const n of ['p', 'm']) gl.disableVertexAttribArray(shade.at(n)); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return {
    draw(v, ships, fade) {
      const storm = 1 + Math.min(1, v.heat) * 0.55, at = [(v.ct / v.k) * v.s, v.st / v.k, (v.ct / v.k) * v.c], t = v.clock % 6000;
      const use = ({ p, u }) => { gl.useProgram(p); const set = (n, f, ...a) => u[n] && gl[f](u[n], ...a); set('o', 'uniform2f', v.cx, v.cy); set('R', 'uniform2f', v.W, v.H); set('rot', 'uniform4f', v.c, v.s, v.ct, v.st); set('at', 'uniform3f', ...at); for (const [n, a] of [['S', v.S], ['k', v.k], ['t', t], ['storm', storm], ['fade', fade], ['D', v.d]]) set(n, 'uniform1f', a); };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      use(ship); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow); gl.uniform1i(ship.u.shade, 0); gl.uniformMatrix4fv(ship.u.light, false, light);
      let done = feed(ship, hull, [['p', 3, 0], ['n', 3, 12], ['m', 4, 24]], 40);
      ships.forEach(([sx, sz, size, haze], i) => { gl.uniform4f(ship.u.ship, sx, sz, size, 0); gl.uniform1f(ship.u.phase, i * 1.7); gl.uniform1f(ship.u.haze, haze); gl.drawArrays(gl.TRIANGLES, 0, count); }); done();
      use(sea); const list = new Float32Array(24); ships.forEach(([sx, sz, size], i) => list.set([sx, sz, size, 0], i * 4)); gl.uniform4fv(sea.u['fleet[0]'], list);
      done = feed(sea, water, [['p', 2, 0]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces); gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0); done();
      use(sky); done = feed(sky, quad, [['p', 2, 0]]); gl.drawArrays(gl.TRIANGLES, 0, 3); done();
      use(spray); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform4f(spray.u.ship, ...ships[0].slice(0, 3), 0); done = feed(spray, drops, [['i', 1, 0]]); gl.drawArrays(gl.POINTS, 0, 420); done(); gl.depthMask(true);
    },
  };
}
