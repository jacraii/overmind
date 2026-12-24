// The ship scene: a 3D two-masted ship on a moving sea at dusk. All of it is made here from numbers; there are no model or picture files.
const TAU = Math.PI * 2, U = 172;
export const SEA = -0.52; // height of the water
export const SUN = [0.56, 0.5, 0.66];
// The ship is laid out on a side plan measured from the reference picture, then given depth.
const plan = (x, y, z = 0) => [(x - 297) / U, (327 - y) / U, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, lerp = (a, b, t) => add(a, sub(b, a), t);
export const MAT = { sail: 0, wood: 1, hull: 2, stars: 3, pennant: 4, blue: 5, rope: 6, lamp: 7, deck: 8, gull: 9, furled: 10 };

// The little things you only see up close: pulleys, mast hoops, rigging boards, anchor, ship's boat, wheel, stern windows, carved bow, barrels and more crew
function fittings({ pole, rope, box, sheet, rib, rail, floor, main, fore }) {
  const block = (p, r = 0.0046) => { pole(add(p, [0, r, 0]), p, r * 0.45, r, MAT.wood, 7); pole(p, add(p, [0, -r, 0]), r, r * 0.45, MAT.wood, 7); };
  for (const p of [[189, 195.5, -0.09], [248, 189.5, 0.08], [178, 240.5, -0.1], [252, 222.5, 0.1], [246, 192.5, -0.1], [314, 182.5, 0.1], [239, 232.5, -0.12], [345, 212.5, 0.13], [157, 315, 0.032], [351, 304, 0.032], [313, 307, 0.032], [412, 286, 0.004], [396, 291.5, 0.008], [307, 221, 0.004], [218, 219, 0.014], [283, 215, 0.014]]) block(plan(...p));
  // Hoops that hold the big sails to the masts
  for (const [m, y0, y1] of [[main, 230, 298], [fore, 226, 303]]) for (let i = 0; i < 11; i++) { const y = y0 + ((y1 - y0) * i) / 10; for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, b = ((k + 1) / 10) * TAU, c = m(y); pole([c[0] + Math.cos(a) * 0.0135, c[1], c[2] + Math.sin(a) * 0.0135], [c[0] + Math.cos(b) * 0.0135, c[1], c[2] + Math.sin(b) * 0.0135], 0.0012, 0.0012, MAT.rope, 3); } }
  // Boards on the hull where the mast ropes are made fast, with their round blocks and iron straps
  for (const X of [229, 294]) for (const side of [1, -1]) for (let k = 0; k < 6; k++) { const p = rib((X + k * 4.4 - 173) / 180, 0.07, side), q = [p[0], p[1], p[2] + side * 0.007]; if (!k) { const e = rib((X + 22 - 173) / 180, 0.07, side); pole(q, [e[0], e[1], e[2] + side * 0.007], 0.0028, 0.0028, MAT.wood, 6); } pole(add(q, [0, 0.002, 0]), add(q, [0, 0.009, 0]), 0.0026, 0.0026, MAT.wood, 6); rope(add(q, [0, 0.009, 0]), add(q, [0, 0.021, -side * 0.002])); pole(add(q, [0, 0.021, -side * 0.002]), add(q, [0, 0.027, -side * 0.002]), 0.0024, 0.0024, MAT.wood, 6); const low = rib((X + k * 4.4 - 173) / 180, 0.3, side); rope(q, [low[0], low[1], low[2] + side * 0.002], 0, 0.0009); }
  // Raised strips along the hull
  for (const side of [1, -1]) for (const v of [0.05, 0.27]) for (let i = 0; i < 40; i++) { const a = rib(i / 40, v, side), b = rib((i + 1) / 40, v, side); pole([a[0], a[1], a[2] + side * 0.0012], [b[0], b[1], b[2] + side * 0.0012], 0.0019, 0.0019, MAT.wood, 4); }
  // Anchor on its beam at the bow
  for (const side of [1, -1]) { const b = rib(0.9, 0, side), h = [b[0] + 0.004, b[1] + 0.006, b[2] + side * 0.03]; pole([b[0], b[1] + 0.006, 0], h, 0.0042, 0.0036); rope(h, add(h, [0, -0.018, 0])); const t = add(h, [0, -0.018, 0]), f = add(t, [-0.004, -0.052, 0]); pole(t, f, 0.0025, 0.003, MAT.rope, 6); pole(add(t, [-0.013, -0.005, 0]), add(t, [0.013, -0.005, 0]), 0.0022, 0.0022, MAT.wood, 5); let p = add(f, [-0.021, 0.015, 0]); for (let i = 1; i <= 8; i++) { const w = -1 + i / 4, q = add(f, [w * 0.021, w * w * 0.015, 0]); pole(p, q, 0.0022, 0.0022, MAT.rope, 5); p = q; } }
  // Carved bow piece, and the chain that holds the bowsprit down
  const stem = rib(1, 0.1, 1); let c = [stem[0], stem[1], 0]; for (let i = 1; i <= 9; i++) { const q = [stem[0] + i * 0.0062, stem[1] + 0.012 * Math.sin(i * 0.36) + i * 0.0026, 0]; pole(c, q, 0.0075 - i * 0.0006, 0.007 - i * 0.0006, i > 6 ? MAT.lamp : MAT.wood, 6); c = q; }
  // The ship's boat hanging behind the stern
  const at = rib(0, 0, 1), sx = at[0] - 0.03, sy = at[1] + 0.004; for (const z of [-0.05, 0.05]) { pole([at[0] + 0.02, at[1], z], [sx, sy + 0.03, z], 0.0026, 0.002, MAT.wood, 5); rope([sx, sy + 0.03, z], [sx, sy + 0.002, z]); }
  sheet((u, v) => { const a = v * Math.PI, w = Math.max(0.02, Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, u)))) ** 0.6; return [sx + Math.cos(a) * 0.017 * w, sy - Math.sin(a) * 0.019 * w + (2 * u - 1) ** 2 * 0.006, (u - 0.5) * 0.14]; }, 16, 8, MAT.furled);
  // Stern windows
  for (const z of [-0.036, -0.012, 0.012, 0.036]) { const p = rib(0, 0.3, 1); box([p[0] - 0.0015, p[1], z], [0.002, 0.007, 0.0072], MAT.wood); box([p[0] - 0.003, p[1], z], [0.0014, 0.0052, 0.0052], MAT.lamp); }
  // Steering wheel, skylight, barrels, coils of rope, pump, stove pipe
  const wheel = [plan(188, 0)[0], floor(188) + 0.026, 0]; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, on = (t, r) => add(wheel, [0, Math.sin(t) * r, Math.cos(t) * r]); pole(on(a, 0.014), on(b, 0.014), 0.0015, 0.0015, MAT.wood, 4); if (i % 2) pole(wheel, on(a, 0.019), 0.0009, 0.0009, MAT.wood, 4); }
  for (const [x, z] of [[246, 0.05], [250, 0.056], [248, -0.05], [312, 0.05], [316, 0.045], [283, -0.05]]) { const p = [plan(x, 0)[0], floor(x), z]; pole(p, add(p, [0, 0.009, 0]), 0.0062, 0.0074, MAT.wood, 9); pole(add(p, [0, 0.009, 0]), add(p, [0, 0.018, 0]), 0.0074, 0.0062, MAT.wood, 9); }
  { const p = [plan(326, 0)[0], floor(326) + 0.02, 0.012]; pole(p, add(p, [0, 0.028, 0]), 0.0032, 0.0032, MAT.rope, 7); pole(add(p, [0, 0.028, 0]), add(p, [0.012, 0.031, 0]), 0.0036, 0.004, MAT.rope, 7); }
  // Crew: legs, coat, arms, head and hat. One is climbing.
  const thin = pole; { const big = 1.45, from = (o, p) => o.map((v, i) => v + (p[i] - v) * big); pole = (a, b, ...r) => { const [r0, r1, ...rest] = r; thin(from(foot, a), from(foot, b), r0 * big, r1 * big, ...rest); }; }
  let foot = [0, 0, 0]; const man = (p, lean = 0, reach = 0) => { foot = p; const hip = add(p, [0, 0.011, 0]), neck = add(p, [lean, 0.0235, 0]); for (const s of [1, -1]) { pole(add(p, [s * 0.0022, 0, 0]), hip, 0.0013, 0.0017, MAT.rope, 5); pole(add(neck, [0, -0.002, s * 0.003]), add(neck, [0.007, reach ? 0.008 : -0.008, s * 0.004]), 0.0011, 0.0009, MAT.rope, 4); } pole(hip, neck, 0.0026, 0.0032, MAT.rope, 6); pole(neck, add(neck, [0, 0.0055, 0]), 0.0018, 0.0021, MAT.furled, 6); pole(add(neck, [0, 0.0048, 0]), add(neck, [0, 0.0058, 0]), 0.0037, 0.0034, MAT.wood, 7); pole(add(neck, [0, 0.0058, 0]), add(neck, [0, 0.0083, 0]), 0.0021, 0.0018, MAT.wood, 6); };
  for (const [x, z, l, up] of [[185, 0.02, 0.001, 0], [199, 0.056, 0, 0], [226, 0.056, 0.003, 1], [236, -0.03, 0, 0], [271, 0.06, 0.002, 0], [279, 0.056, -0.002, 1], [297, 0.045, 0.002, 1], [306, 0.05, 0, 0], [334, 0.024, 0.002, 0], [341, 0.012, 0.003, 0]]) man([plan(x, 0)[0], floor(x), z], l, up);
  man(add(fore(206), [0.006, -0.002, 0.024]), 0.002, 1);
}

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
  const rope = (a, b, sag = 0, r = 0.0012) => { const n = sag ? 8 : 1; let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = lerp(a, b, t); q[1] -= Math.sin(t * Math.PI) * sag; pole(p, q, r, r, MAT.rope, 3); p = q; } };
  const box = ([x, y, z], [w, h, d], mat) => { for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [1, -1]) { const S = [w, h, d], c = [x, y, z].map((v, k) => v + n[k] * s * S[k]), P = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => c.map((v, k) => v + (a[k] * i + b[k] * j) * S[k])); for (const k of [0, 1, 2, 2, 1, 3]) corner(P[k], n.map((v) => v * s), k % 2, k >> 1, mat, 0); } };

  // Sails: four corners, how far they belly toward us, and how the cut edges curve
  const sail = ([a, b, c, d], belly, { arch = 0, lee = 0, slack = 0.45, kind = 0 } = {}) => {
    const A = plan(...a), B = plan(...b), C = plan(...c), D = plan(...d);
    sheet((u, v) => {
      const p = lerp(lerp(A, B, u), lerp(D, C, u), v), across = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.75, down = Math.sin(Math.PI * Math.min(1, Math.max(0, v)) ** 0.8) * 0.8 + 0.2 * v * (1 - v) * 4, puff = across * down;
      return [p[0] + puff * belly * 0.32 + Math.sin(Math.PI * v) * lee * u, p[1] + across * v ** 3 * arch - puff * belly * 0.06 - across * (1 - v) ** 4 * 0.012, p[2] + puff * belly + across * v ** 2 * belly * 0.18];
    }, 40, 34, MAT.sail + kind * 0.1, (u, v) => Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * slack + (1 - Math.abs(2 * u - 1)) * v ** 4 * 0.5);
  };
  const main = (y, z = 0) => plan(195 + ((y - 128) / 172) * 46, y, z), fore = (y, z = 0) => plan(260 + ((y - 130) / 175) * 47, y, z);
  // Lower mast, then a thinner topmast joined just above the crosstrees
  for (const [m, low, join, top] of [[main, 322, 214, 124], [fore, 322, 210, 126]]) { pole(m(low), m(join - 6), 0.0105, 0.008); pole(m(join + 8, 0.006), m(top, 0.004), 0.0058, 0.0022); box(m(join), [0.026, 0.0035, 0.034], MAT.wood); pole(m(join - 6, -0.04), m(join - 6, 0.04), 0.0028); }

  sail([[193, 193, -0.07], [243, 189, 0.06], [247, 222, 0.08], [183, 237, -0.09]], 0.13, { arch: 0.03, kind: 1 });
  sail([[186, 239, 0.012], [221, 227, 0.012], [241, 300, 0.012], [157, 315, 0.03]], 0.15, { lee: 0.02 });
  sail([[251, 190, -0.08], [308, 182, 0.08], [337, 213, 0.11], [245, 229, -0.1]], 0.17, { arch: 0.035, kind: 1 });
  sail([[249, 229, 0.015], [286, 221, 0.015], [306, 306, 0.015], [238, 313, 0.04]], 0.17, { lee: 0.02 });
  sail([[289, 222, 0.004], [293, 221, 0.004], [347, 301, 0.004], [313, 307, 0.03]], 0.1, { kind: 2 });
  sail([[303, 222, 0.002], [307, 221, 0.002], [412, 286, 0.002], [351, 304, 0.03]], 0.125, { kind: 3 });

  // Yards, gaffs and booms
  for (const [a, b, r] of [[[189, 194, -0.09], [248, 188, 0.08], 0.0048], [[178, 239, -0.1], [252, 221, 0.1], 0.0058], [[246, 191, -0.1], [314, 181, 0.1], 0.0052], [[239, 231, -0.12], [345, 211, 0.13], 0.0062], [[152, 317, 0.03], [242, 303, 0.012], 0.0062], [[234, 315, 0.04], [308, 308, 0.014], 0.0052], [[176, 233, 0.01], [224, 222, 0.012], 0.0046]]) { const p = plan(...a), q = plan(...b), m = lerp(p, q, 0.5); pole(p, m, r * 0.42, r * 0.8); pole(m, q, r * 0.8, r * 0.42); }
  pole(plan(338, 312), plan(396, 291.5), 0.0105, 0.008); pole(plan(388, 293.5, 0.005), plan(443, 275, 0.005), 0.0066, 0.0032);
  // The rolled-up top sails, tied to their yards
  for (const [m, x0, x1, y0, y1] of [[main, 190, 226, 167, 172], [fore, 253, 291, 167, 174]]) {
    const a = plan(x0, y0, -0.045), b = plan(x1, y1, 0.05); pole(add(a, sub(b, a), -0.05), add(b, sub(b, a), 0.05), 0.004);
    sheet((u, v) => { const t = v * TAU, lump = 0.62 * Math.exp(-(((u - 0.33) / 0.2) ** 2)) + Math.exp(-(((u - 0.73) / 0.16) ** 2)), r = (0.0035 + 0.027 * lump) * (1 + 0.1 * Math.sin(t * 3 + u * 19) + 0.05 * Math.sin(t * 7 - u * 40)) * (1 - 0.8 * u ** 14); const p = lerp(a, b, u); return [p[0] - Math.cos(t) * r * 0.25, p[1] - 0.012 + Math.sin(t) * r, p[2] + Math.cos(t) * r]; }, 60, 18, MAT.furled);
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
  for (const [x, y, z] of [[173, 309, 0.05], [173, 309, -0.05]]) { const p = plan(x, y, z); pole(add(p, [0, -0.02, 0]), p, 0.0016); pole(p, add(p, [0, 0.01, 0]), 0.0036, 0.003, MAT.lamp, 7); pole(add(p, [0, 0.01, 0]), add(p, [0, 0.014, 0]), 0.0042, 0.0006, MAT.wood, 7); }

  // Small fittings
  fittings({ pole, rope, box, sheet, rib, rail, floor, main, fore });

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
const vec3 SUN = vec3(${SUN.map((v) => (v / Math.hypot(...SUN)).toFixed(4))}), WARM = vec3(1.02, .90, .76), HORIZON = vec3(.315, .358, .425);
`;
// Shared camera: the same one the dots use, so they land exactly on the ship. w carries distance.
const CAMERA = `uniform float grain; uniform vec2 o, R; uniform vec4 rot; uniform float S, k, t, storm, fade;
vec4 place(vec3 p) {
  float X = p.x * rot.x - p.z * rot.y, Z = p.x * rot.y + p.z * rot.x, w = 1. - (p.y * rot.w + Z * rot.z) * k;
  return vec4((o.x / R.x * 2. - 1.) * w + X * S / R.x * 2., (1. - o.y / R.y * 2.) * w + (p.y * rot.z - Z * rot.w) * S / R.y * 2., 1.0053 * w - .1203, w);
}
vec3 eye() { float Z = rot.z / k; return vec3(Z * rot.y, rot.w / k, Z * rot.x); }
`;
// Slightly darker at the edges, with the faint brush grain of a painting
const FINISH = `
uniform highp float grain;
vec3 finish(vec3 c) { if (grain > 0.) { float g = dot(c, vec3(.3, .59, .11)); c = pow(max(mix(vec3(g), c, 1.38), 0.), vec3(.84)); } c = clamp(c, 0., 1.); vec2 q = gl_FragCoord.xy / (R * D) - .5; c *= 1.03 - dot(q, q) * .26; vec2 w = gl_FragCoord.xy / D; c *= .985 + .03 * noise(w * vec2(.9, .22)) * noise(w * vec2(.2, .8)) * 2.; return (c + (hash(gl_FragCoord.xy) - .5) * .014) * fade; }
`;
const WAVES = `
uniform vec4 fleet[6];
// Rolling swell with narrow crests. Gives height, and the slope in x and z.
vec3 wave(vec2 p, vec2 dir, float len, float high, float speed, float sharp) { float f = 6.2832 / len, a = dot(dir, p) * f + t * speed, s = sin(a) * .5 + .5, q = pow(s, sharp); return vec3(high * (2. * q - .72), high * sharp * pow(max(s, .0001), sharp - 1.) * cos(a) * f * dir); }
float peaks(vec2 p) { float s = 0., a = .55; for (int i = 0; i < 4; i++) { float n = 1. - abs(2. * noise(p) - 1.); s += a * n * n; p = mat2(1.7, 1.1, -1.1, 1.7) * p + 3.1; a *= .48; } return s; }
vec2 wavelet(vec2 p) { return p * vec2(2.9, 3.5) + vec2(t * .34, t * .16) + (vec2(noise(p * 1.7), noise(p * 1.7 + 8.)) - .5) * 1.1; }
float quiet(vec2 p) { vec2 d = p - fleet[0].xy - vec2(-.18, .1); return 1. - .75 * exp(-dot(d * vec2(1.1, 2.6), d * vec2(1.1, 2.6))); }
float tall(float away) { return (1. + .95 * smoothstep(4.5, 10., away)) * smoothstep(70., 16., away); }
vec3 swell(vec2 p) {
  float calm = 1.; for (int i = 0; i < 6; i++) if (fleet[i].z > 0.) { vec2 d = (p - fleet[i].xy) / fleet[i].z - vec2(-.18, .12); calm *= 1. - .84 * exp(-dot(d * vec2(1.15, 1.9), d * vec2(1.15, 1.9))); }
  p += vec2(noise(p * .7) - .5, noise(p * .7 + 9.) - .5) * .55;
  return calm * (wave(p, vec2(.94, .34), 1.62, .034, 1.05, 2.5) + wave(p, vec2(.62, -.78), 1.04, .027, -1.3, 2.7) + wave(p, vec2(-.33, .94), .83, .017, 1.6, 2.4) + wave(p, vec2(.99, -.12), .52, .015, 2.1, 2.9) + wave(p, vec2(.5, .86), .36, .0095, -2.6, 2.9) + wave(p, vec2(.86, -.5), .21, .0042, 3.3, 2.6)) * storm;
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
    q = vec3(q.x * c - q.y * s, q.x * s + q.y * c + sin(t * 1.3 + phase) * .012 + .016, q.z); v = vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
  }
  P = q * ship.z + vec3(ship.x, ${SEA}, ship.y); N = v; gl_Position = place(P); far = gl_Position.w; gl_PointSize = grain * (.75 + .5 * hash(p.xy * 91.7));
}`;
const SHIP_FRAG = `${NOISE}uniform vec2 R; uniform float D, fade, haze, t; uniform sampler2D shade; uniform mat4 light; uniform vec3 at;
varying vec3 N, L, P; varying vec3 uv; varying float far;${FINISH}
float lit(vec3 p, float bias) { vec3 q = (light * vec4(p, 1.)).xyz * .5 + .5; float s = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec4 c = texture2D(shade, q.xy + vec2(i, j) * .0014); s += step(q.z - bias, dot(c, vec4(1., 1. / 255., 1. / 65025., 0.))); } return s / 9.; }
void main() {
  float mat = floor(uv.z + .5), stainy = fbm(uv.xy * vec2(3.4, 2.2) + L.xy * 2.); vec3 V = normalize(at - P), n = normalize(N); if (dot(n, V) < 0.) n = -n;
  vec3 base; float shine = 0., thin = 0., glow = 0.;
  if (mat < .5) {
    // Cloth: sewn panels, a reef band with its ties, rope around the edge, folds pulled out from the corners, old stains
    float strip = uv.x * 9., seam = smoothstep(.055, .0, abs(fract(strip) - .5) - .0) , hem = min(min(uv.x, 1. - uv.x), min(uv.y, 1. - uv.y));
    float fold = 0.; for (int i = 0; i < 4; i++) { vec2 c = vec2(i == 1 || i == 2 ? 1. : 0., i > 1 ? 1. : 0.), d = uv.xy - c; fold += sin(atan(d.y, d.x) * 34. + noise(d * 5.) * 3.) * exp(-length(d) * 4.2); }
    float stain = fbm(vec2(uv.x * 3.2 + L.x * 3., uv.y * 2.6 + L.x)), weave = noise(uv.xy * vec2(260., 240.));
    n = normalize(n + vec3(fold * .075 + (fract(strip) - .5) * .06, (fbm(uv.xy * vec2(3., 5.) + L.xy * 3.) - .5) * .22, 0.));
    base = vec3(1.) * (.965 + .05 * weave) * (1. - seam * .045) * mix(.93, 1.03, smoothstep(.25, .7, stain)); base *= 1. - .16 * smoothstep(.014, .003, hem);
    for (int i = 0; i < 2; i++) { float b = abs(uv.y - .74 - float(i) * .11); base *= 1. - .07 * smoothstep(.008, .002, b); base *= 1. - .16 * smoothstep(.06, .02, abs(fract(uv.x * 16.) - .5)) * step(b, .016) * step(-.004, uv.y - .74 - float(i) * .11); }
    thin = .5;
  } else if (mat < 1.5) { base = mix(vec3(.115, .075, .07), vec3(.33, .215, .165), noise(vec2(L.x * 40. + L.y * 14., uv.x * 9.)) * .7 + .15); shine = .3; }
  else if (mat < 2.5) {
    float up = 1. - uv.y, plank = smoothstep(.12, .0, abs(fract(uv.y * 17.) - .5) - .38), age = fbm(vec2(L.x * 22., L.y * 70.));
    base = mix(vec3(.085, .09, .105), vec3(.20, .195, .195), age) * (1. - .45 * plank) * (1. - .3 * smoothstep(.46, .5, abs(fract(uv.x * 11. + floor(uv.y * 17.) * .37) - .5))); shine = .5;
    base = mix(base, mix(vec3(.42, .40, .365), vec3(.66, .63, .57), age), smoothstep(.008, .002, abs(uv.y - .185) - .021) * .85); base = mix(base, vec3(.5, .47, .42), smoothstep(.006, .002, abs(uv.y - .085) - .003) * .7);
    base = mix(base, vec3(.24, .165, .13), smoothstep(.05, .03, uv.y)); base = mix(base, vec3(.25, .16, .125), smoothstep(.68, .72, uv.y) * .9);
    float port = step(abs(fract(uv.x * 13.) - .5), .1) * step(abs(uv.y - .185), .024) * step(.12, uv.x) * step(uv.x, .86); base = mix(base, vec3(.03), port); glow = port * .3;
  } else if (mat < 3.5) {
    float stripe = step(.5, fract(uv.y * 6.5)); base = mix(vec3(.80, .76, .74), vec3(.53, .21, .24), stripe);
    if (uv.x < .43 && uv.y < .54) { vec2 s = fract(vec2(uv.x / .43 * 5., uv.y / .54 * 4.)) - .5; base = mix(vec3(.74, .74, .77), vec3(.13, .19, .36), smoothstep(.16, .24, length(s))); } thin = .5;
  } else if (mat < 4.5) { base = vec3(.86, .85, .84); base = mix(base, vec3(.50, .55, .62), smoothstep(.35, 1., uv.y) * .55); thin = .6; }
  else if (mat < 5.5) { base = vec3(.19, .29, .47); thin = .5; } else if (mat < 6.5) base = vec3(.20, .17, .16);
  else if (mat < 7.5) { base = vec3(.6, .4, .15); glow = 1.1; } else if (mat < 8.5) base = vec3(.36, .29, .23) * (.8 + .3 * noise(vec2(L.x * 9., L.z * 190.)));
  else if (mat < 9.5) base = vec3(.93, .92, .9); else { base = vec3(.88, .86, .83) * (.8 + .28 * noise(vec2(uv.x * 26., uv.y * 7.))) * (1. - .35 * smoothstep(.09, .03, abs(fract(uv.x * 7.) - .5))); thin = .15; }
  float face = dot(n, SUN), sun = mat > 8.5 && mat < 9.5 ? 1. : lit(L, mat < .5 ? .03 : .008); if (mat < .5) sun = mix(.5, 1., sun);
  float kind = floor(uv.z * 10. + .5), cloth = 0.;
  if (mat < .5) {
    // Where the painter put the shade: by the mast on the big sails, low and aft on the square ones, behind the next sail on the inner jib
    float shade = kind < .5 ? smoothstep(.42, 1.12, uv.x * .82 + uv.y * .72) * 1.1 + .3 * smoothstep(.28, .0, uv.x) * smoothstep(.1, .9, uv.y) : kind < 1.5 ? smoothstep(.62, .0, uv.x * .75 + abs(uv.y - .62) * .9) * .85 + .25 * smoothstep(.35, .7, uv.y) * smoothstep(1., .8, uv.y) : kind < 2.5 ? smoothstep(.34, .56, uv.y * .8 + uv.x * .22) * .72 : smoothstep(.5, 1.2, uv.y + (1. - uv.x) * .35) * .32;
    cloth = clamp(.72 + .8 * (face - .5) + .16 * n.y + .1 * (sun - .75) * 2. - shade * .74 + .3 * smoothstep(.12, .0, uv.y) * step(.5, kind) + (stainy - .47) * .3, 0., 1.);
  }
  vec3 sky = mix(vec3(.2, .225, .255), vec3(.5, .485, .55), n.y * .5 + .5) + vec3(.2, .11, .05) * max(0., n.x) * .55;
  vec3 c = base * (sky + WARM * .84 * max(face, 0.) * sun + WARM * vec3(1., .82, .6) * thin * max(-face, 0.) * .62 + thin * .05);
  if (mat < .5) c = base * mix(mix(vec3(.275, .292, .325), vec3(.555, .54, .505), smoothstep(0., .5, cloth)), vec3(.90, .825, .725), smoothstep(.4, .92, cloth));
  c += WARM * shine * pow(max(dot(n, normalize(SUN + V)), 0.), 46.) * .55 * sun + shine * vec3(.3, .3, .37) * pow(1. - max(dot(n, V), 0.), 4.) * .4;
  if (mat > 1.5 && mat < 2.5) c = mix(c, c * .55 + vec3(.05, .07, .08), smoothstep(.035, -.005, L.y + .01 * noise(vec2(L.x * 40., t))));
  c += vec3(1., .62, .25) * glow * (.55 + .08 * sin(t * 9. + L.x * 60.));
  gl_FragColor = vec4(finish(mix(c, HORIZON + vec3(.045, .03, .02), haze)), 1.);
}`;
const SHADE_VERT = 'precision highp float; attribute vec3 p; attribute vec4 m; uniform mat4 light; varying float z; void main() { gl_Position = light * vec4(p, 1.); if (m.z > 8.5 && m.z < 9.5) gl_Position = vec4(9.); z = gl_Position.z * .5 + .5; }';
const SHADE_FRAG = 'precision highp float; varying float z; void main() { vec3 c = fract(z * vec3(1., 255., 65025.)); gl_FragColor = vec4(c - c.yzz * vec3(1. / 255., 1. / 255., 0.), 1.); }';

const SKY_VERT = 'attribute vec2 p; uniform float grain; void main() { gl_Position = vec4(p, .9999, 1.); gl_PointSize = grain; }';
const SKY_FRAG = `${NOISE}uniform vec2 o, R; uniform vec4 rot; uniform float S, k, t, D, fade;${FINISH}
void main() {
  vec2 q = vec2(gl_FragCoord.x / D - o.x, gl_FragCoord.y / D - (R.y - o.y)) / S; float Z = -q.y * rot.w - rot.z / k, h = q.y * rot.z - rot.w / k, X = q.x;
  vec2 g = vec2(X * rot.x + Z * rot.y, -X * rot.y + Z * rot.x); float e = h / length(g), a = atan(g.x, -g.y);
  // Bottom to top, using colors measured from the reference painting
  float drift = t * .0011; vec2 v = vec2(a + drift, e); float wob = (fbm(v * vec2(7., 30.)) - .47) * .02, y = e + wob * smoothstep(.0, .05, e);
  vec3 c = mix(HORIZON, vec3(.345, .375, .432), smoothstep(.0, .035, y)); c = mix(c, vec3(.52, .468, .462), smoothstep(.030, .06, y)); c = mix(c, vec3(.655, .565, .505), smoothstep(.055, .072, y));
  c = mix(c, vec3(.668, .605, .567), smoothstep(.07, .092, e)); c = mix(c, vec3(.688, .640, .620), smoothstep(.09, .13, e)); c = mix(c, vec3(.732, .714, .702), smoothstep(.13, .19, e)); c = mix(c, vec3(.735, .728, .738), smoothstep(.19, .26, e));
  // Loose grey brushwork, and big pale clouds coming in at the top
  float brush = fbm(v * vec2(6., 19.) + fbm(v * vec2(11., 26.)) * 1.1); c *= mix(vec3(1.), mix(vec3(.88, .895, .925), vec3(1.045, 1.03, 1.02), smoothstep(.28, .66, brush)), smoothstep(.09, .16, e));
  float high = fbm(v * vec2(7., 12.) + 3.7) + (e - .235) * 3.6 + abs(a) * .12, soft = fbm(v * vec2(24., 40.)); c = mix(c, mix(vec3(.76, .715, .75), vec3(.93, .895, .905), smoothstep(.42, .74, high + (soft - .5) * .5)), smoothstep(.46, .6, high + (soft - .5) * .16) * .9);
  // A low shelf of cloud with a few tall heads, lit from the right
  for (int i = 0; i < 3; i++) {
    float n = float(i), size = 34. + n * 13.; vec2 w = vec2(a + drift * (1.4 + n * .6), e) * size + vec2(n * 17.3 + 4., n * 5.1);
    float tall = smoothstep(.56, .82, noise(vec2(w.x * .34 + n * 9., n * 3.))), top = .079 - n * .0085 + .006 * (noise(vec2(w.x * .16, n)) - .5) + tall * (.026 - n * .007), puff = heap(w), side = heap(w + vec2(.26, .3));
    float edge = top + (puff - .48) * (.0045 + .022 * tall) - e, body = smoothstep(-.0009, .0022, edge), sun = clamp(.5 + (puff - side) * mix(.55, 1.35, tall) + tall * .2 + .06 - (edge - .006) * 10., 0., 1.);
    vec3 tint = mix(mix(vec3(.585, .485, .46), vec3(.745, .635, .545), smoothstep(.1, .5, sun)), vec3(.87, .77, .655), smoothstep(.5, .95, sun));
    float strand = fbm(vec2(w.x * .5, e * 330.)); c = mix(c, mix(tint, mix(vec3(.50, .455, .455), vec3(.66, .555, .49), smoothstep(.35, .6, strand)), smoothstep(.006, .02, edge) * .8), body * (.94 - n * .16) * smoothstep(.036, .066, y));
  }
  gl_FragColor = vec4(finish(c), 1.);
}`;
const SEA_VERT = `${NOISE}${CAMERA}${WAVES}
attribute vec2 p; uniform float low; varying vec3 P; varying float far;
void main() {
  // The grid fans out from the viewer, so near water gets the detail and far water reaches the horizon
  float away = low * pow(147. / low, p.y), X = p.x * (R.x / S * .62 * away * k + .3), Z = 1. / k - away; vec2 g = vec2(X * rot.x + Z * rot.y, -X * rot.y + Z * rot.x);
  P = vec3(g.x, ${SEA} + (swell(g).x + (peaks(wavelet(g)) - .4) * .072 * quiet(g) * storm) * tall(away), g.y); if (grain > 0.) P.y += .004; gl_Position = place(P); far = away; gl_PointSize = grain * (.7 + .6 * hash(p * 57.3));
}`;
const SEA_FRAG = `${NOISE}uniform vec2 R; uniform float D, fade, t, storm; uniform vec3 at;${FINISH}${WAVES}
varying vec3 P; varying float far;
vec3 above(vec3 d) { float e = max(d.y, 0.); vec3 c = mix(vec3(.40, .41, .44), vec3(.66, .59, .54), smoothstep(.02, .16, e)); return mix(c, vec3(.60, .59, .60), smoothstep(.15, .6, e)) + vec3(.22, .16, .09) * pow(max(dot(d, SUN), 0.), 6.); }
void main() {
  vec3 w = swell(P.xz) * tall(far); float near = smoothstep(26., 3., far), fine = smoothstep(9., 2.5, far), e = .012;
  float a0 = noise(P.xz * 2.3);
  // Wind chop on top of the swell: ripples stretched across the wind
  vec2 q = P.xz * vec2(5.2, 9.) + w.yz * .22 + vec2(t * .5, t * .22), r = P.xz * vec2(19., 31.) - vec2(t * 1.2, t * -.7);
  vec2 h = wavelet(P.xz), h2 = P.xz * vec2(9.5, 13.) - vec2(t * .7, t * -.4) + a0 * 1.5; float tiny = peaks(h2), tinyx = peaks(h2 + vec2(.09, 0.)), tinyz = peaks(h2 + vec2(0., .09)); float a = fbm(q), ax = fbm(q + vec2(.16, 0.)), az = fbm(q + vec2(0., .16)), pk = peaks(h), pkx = peaks(h + vec2(.07, 0.)), pkz = peaks(h + vec2(0., .07)), b = noise(r), bx = noise(r + vec2(.3, 0.)), bz = noise(r + vec2(0., .3));
  vec2 slope = w.yz * 1.12 + ((vec2(ax, az) - a) * 2.1 * near + (vec2(pkx, pkz) - pk) * vec2(2.8, 3.5) * quiet(P.xz) + (vec2(tinyx, tinyz) - tiny) * vec2(1.5, 1.9) * smoothstep(16., 4., far)) * storm + (vec2(bx, bz) - b) * .34 * fine;
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), V = normalize(at - P); float height = (w.x / tall(far) + .05 * (a - .45) + .085 * (pk - .4)) / (.075 * storm);
  float fres = .03 + .97 * pow(1. - max(dot(n, V), 0.), 4.2), face = max(dot(n, SUN), 0.); vec3 up = reflect(-V, n); up = normalize(vec3(up.x, sqrt(up.y * up.y + .03), up.z));
  // Dark in the troughs, green where light comes through a crest
  float wash = fbm(P.xz * vec2(1.1, 2.3) + vec2(t * .05, 0.)); vec3 c = mix(vec3(.115, .165, .21), vec3(.355, .365, .36), smoothstep(-.9, 1.3, height + (wash - .47) * 1.9)) * mix(.6, 1.22, smoothstep(.05, .9, face)) + vec3(.215, .165, .105) * smoothstep(.1, 1.5, height + (wash - .47)) * (.1 + face);
  c += vec3(.20, .185, .125) * (smoothstep(.72, .93, pk) + .6 * smoothstep(.8, .98, tiny) * near) * smoothstep(-.3, 1.1, height) * mix(.5, 1., near); // pale lick along each sharp crest
  c = mix(c, above(up), clamp(fres * .42, 0., .34)); c += vec3(.10, .085, .05) * smoothstep(.5, .92, face) * smoothstep(-.5, .9, height);
  c += vec3(.7, .58, .42) * pow(max(dot(n, normalize(SUN + V)), 0.), 120.) * .5 * near;
  // Foam: broken caps on the crests, streaks running down behind them
  float lace = fbm(P.xz * vec2(17., 24.) + vec2(t * .35, 0.) + a * 2.), cap = smoothstep(1.25, 2.3, height + (lace - .5) * 1.7), streak = smoothstep(.6, .74, fbm(P.xz * vec2(3.2, 15.) + vec2(t * .16, a))) * smoothstep(-.4, .7, height) * .4, foam = cap * smoothstep(.36, .62, lace) + streak;
  for (int i = 0; i < 6; i++) {
    vec4 s = fleet[i]; if (s.z <= 0.) continue; vec2 d = (P.xz - s.xy) / s.z; if (abs(d.x) > 3. || abs(d.y) > 1.2) continue;
    // White water along the hull, a bow wave, a wake behind, and the ship's own dark reflection
    float along = clamp((d.x + .72) / 1.06, 0., 1.), wide = .1 * (1. - pow(max(0., (along - .6) / .4), 2.)), off = abs(d.y) - wide, inside = step(-.74, d.x) * step(d.x, .4);
    foam += inside * smoothstep(.055, -.01, off + (lace - .5) * .07) * 1.1; foam += smoothstep(.13, .0, length((d - vec2(.36, 0.)) * vec2(1., .8)) + (lace - .5) * .12);
    float back = -.68 - d.x, trail = abs(abs(d.y) - .055 - back * .16); foam += step(0., back) * exp(-back * 1.3) * (smoothstep(.055, 0., trail + (lace - .5) * .08) * .9 + smoothstep(.09, .0, abs(d.y)) * smoothstep(.42, .66, lace) * .8);
    float below = smoothstep(.02, .1, d.y) * smoothstep(1.1, .12, d.y), rx = d.x + n.x * .35, hull = smoothstep(.62, .5, abs(rx + .18)); c = mix(c, vec3(.025, .035, .045), below * hull * smoothstep(.4, .1, d.y) * .72); c += vec3(.42, .39, .33) * below * smoothstep(.75, .35, abs(rx + .02)) * smoothstep(.16, .42, d.y) * smoothstep(.45, .85, n.z * .5 + a) * .5;
  }
  c = mix(c, vec3(.70, .685, .62) * (.72 + .42 * face), clamp(foam, 0., .86) * mix(.35, 1., near));
  c = mix(c, HORIZON, 1. - exp(-max(0., far - 5.) * .062)); if (grain > 0.) c = c * .9 + vec3(.028, .05, .066); gl_FragColor = vec4(finish(c), 1.);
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

// Dots for the all-dots look: spread over the ship's surfaces, the water and the sky. They're shuffled, so drawing fewer just thins them out.
export const GRAINS = { ship: 900000, sea: 900000, sky: 520000 };
function grains(mesh) {
  let s = 77; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const tris = mesh.length / 30, area = new Float64Array(tris), boost = { [MAT.rope]: 7, [MAT.wood]: 2.2, [MAT.lamp]: 3, [MAT.furled]: 1.5, [MAT.deck]: 0.7, [MAT.hull]: 1.5, [MAT.gull]: 0.02, [MAT.stars]: 1.6, [MAT.blue]: 1.6, [MAT.pennant]: 1.5 }; let total = 0;
  for (let n = 0; n < tris; n++) { const o = n * 30, e = (k, q) => mesh[o + k + q] - mesh[o + q], ax = e(10, 0), ay = e(10, 1), az = e(10, 2), bx = e(20, 0), by = e(20, 1), bz = e(20, 2); area[n] = total += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) * (boost[Math.round(mesh[o + 8])] ?? 1); }
  const ship = new Float32Array(GRAINS.ship * 10), sea = new Float32Array(GRAINS.sea * 2), sky = new Float32Array(GRAINS.sky * 2);
  // Walks over the triangles in order and spreads the dots evenly inside each one, so the sails have no holes
  for (let k = 0, lo = 0, own = 0, du = 0, dv = 0; k < GRAINS.ship; k++) {
    const pick = ((k + 0.5) / GRAINS.ship) * total; while (lo < tris - 1 && area[lo] < pick) { lo++; own = 0; } if (!own++) { du = r(); dv = r(); }
    let u = (own * 0.7548776662 + du) % 1, v = (own * 0.5698402910 + dv) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, o = lo * 30, at = ((k * 611953) % GRAINS.ship) * 10; for (let q = 0; q < 10; q++) ship[at + q] = mesh[o + q] * w + mesh[o + 10 + q] * u + mesh[o + 20 + q] * v;
  }
  // Even over the screen, not over the water, so near and far look equally fine
  for (let k = 0; k < GRAINS.sea; k++) { sea[k * 2] = ((k * 0.7548776662466927) % 1) * 2 - 1; const away = 1 / (1 / 1.05 + (1 / 147 - 1 / 1.05) * ((k * 0.5698402909980532) % 1)); sea[k * 2 + 1] = Math.log(away / 1.05) / Math.log(140); }
  for (let k = 0; k < GRAINS.sky; k++) { sky[k * 2] = ((k * 0.7548776662466927) % 1) * 2 - 1; sky[k * 2 + 1] = ((k * 0.5698402909980532) % 1) * 1.4 - 0.4; }
  return { ship, sea, sky };
}

/** How many dots the all-dots look draws for these ships. */
export const share = ([, z, size]) => Math.round(GRAINS.ship * Math.min(1, (size * 5) / (5 - z)) ** 2);
export const grainCount = (ships, view) => Math.round(thin(view) * ships.reduce((n, s) => n + share(s), GRAINS.sea + GRAINS.sky));
// Small windows get fewer dots, so they stay separate instead of merging into a solid picture
const thin = (v) => Math.min(1, Math.max(0.12, (v.W * v.H * v.d * v.d) / 1.4e6));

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

  let dust = null; const sprinkle = () => (dust ??= Object.fromEntries(Object.entries(grains(mesh)).map(([k, a]) => [k, buffer(a)])));
  return {
    sprinkle,
    draw(v, ships, fade) {
      if (v.dots) { sprinkle(); fade *= 1.22; }
      const grain = v.dots ? Math.max(1.5, Math.sqrt((v.W * v.H * v.d * v.d) / 1.75e6) * 1.5) : 0, few = thin(v), hollow = (on, room = 500) => { gl.colorMask(!on, !on, !on, !on); if (on) gl.enable(gl.POLYGON_OFFSET_FILL); else gl.disable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(room > 1000 ? 5 : 1, room); };
      const storm = 1 + Math.min(1, v.heat) * 0.55, at = [(v.ct / v.k) * v.s, v.st / v.k, (v.ct / v.k) * v.c], t = v.clock % 6000;
      const use = ({ p, u }) => { gl.useProgram(p); const set = (n, f, ...a) => u[n] && gl[f](u[n], ...a); set('o', 'uniform2f', v.cx, v.cy); set('R', 'uniform2f', v.W, v.H); set('rot', 'uniform4f', v.c, v.s, v.ct, v.st); set('at', 'uniform3f', ...at); for (const [n, a] of [['S', v.S], ['k', v.k], ['t', t], ['storm', storm], ['fade', fade], ['D', v.d], ['grain', grain], ['low', v.H > v.W * 1.3 ? 0.45 : 1.05]]) set(n, 'uniform1f', a); };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      const list = new Float32Array(24); ships.forEach(([sx, sz, size], i) => list.set([sx, sz, size, 0], i * 4));
      const waves = (hidden) => { use(sea); gl.uniform4fv(sea.u['fleet[0]'], list); if (hidden) { gl.uniform1f(sea.u.grain, 0); hollow(true, 1800); } const off = feed(sea, water, [['p', 2, 0]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces); gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0); off(); if (hidden) hollow(false); };
      use(ship); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow); gl.uniform1i(ship.u.shade, 0); gl.uniformMatrix4fv(ship.u.light, false, light);
      let done = feed(ship, hull, [['p', 3, 0], ['n', 3, 12], ['m', 4, 24]], 40);
      ships.forEach(([sx, sz, size, haze], i) => { gl.uniform4f(ship.u.ship, sx, sz, size, 0); gl.uniform1f(ship.u.phase, i * 1.7); gl.uniform1f(ship.u.haze, haze); if (v.dots) hollow(true); gl.drawArrays(gl.TRIANGLES, 0, count); if (v.dots) hollow(false); }); done();
      if (v.dots) { waves(true); use(ship); gl.uniform1i(ship.u.shade, 0); gl.uniformMatrix4fv(ship.u.light, false, light); gl.uniform1f(ship.u.grain, grain * 0.85); done = feed(ship, dust.ship, [['p', 3, 0], ['n', 3, 12], ['m', 4, 24]], 40); ships.forEach(([sx, sz, size, haze], i) => { gl.uniform4f(ship.u.ship, sx, sz, size, 0); gl.uniform1f(ship.u.phase, i * 1.7); gl.uniform1f(ship.u.haze, haze); gl.drawArrays(gl.POINTS, 0, Math.round(few * share([sx, sz, size]))); }); done(); }
      if (v.dots) { use(sea); gl.uniform4fv(sea.u['fleet[0]'], list); gl.uniform1f(sea.u.fade, fade * 1.22); done = feed(sea, dust.sea, [['p', 2, 0]]); gl.drawArrays(gl.POINTS, 0, Math.round(few * GRAINS.sea)); done(); } else waves(false);
      use(sky); if (v.dots) { gl.uniform1f(sky.u.fade, fade * 0.84); gl.uniform1f(sky.u.grain, grain * 0.92); } done = feed(sky, v.dots ? dust.sky : quad, [['p', 2, 0]]); if (v.dots) gl.drawArrays(gl.POINTS, 0, Math.round(few * GRAINS.sky)); else gl.drawArrays(gl.TRIANGLES, 0, 3); done();
      use(spray); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform4f(spray.u.ship, ...ships[0].slice(0, 3), 0); done = feed(spray, drops, [['i', 1, 0]]); gl.drawArrays(gl.POINTS, 0, 420); done(); gl.depthMask(true);
    },
  };
}
