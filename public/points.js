// Draws the dots on the graphics card, plus two kinds of surface: plain ones that hide what's behind them, and the ring of words.
import { createSea } from '/sea.js';
export const MAX = 170000, DENSE = 500000;
const VERT = `precision highp float;
attribute vec3 a, b, ca, cb; attribute float i;
uniform float kindA, kindB, ease, morph, S, d, size, na, nb, k, heat, t, alpha, level, blast; uniform vec2 o, R; uniform vec4 rot, boatA, boatB;
varying vec4 col;
// Rocks the ship and moves the waves. boat: first ship dot, first dot after it, first sea dot, sea level.
vec3 sail(vec3 p, vec4 boat) {
  if (boat.y < 1. || i < boat.z) return p;
  if (i >= boat.x && i < boat.y) { float r = sin(t * .9) * .04, c = cos(r), s = sin(r), h = p.y - boat.w; return vec3(p.x * c - h * s, boat.w + p.x * s + h * c + sin(t * 1.3) * .016, p.z); }
  return p + vec3(0., (sin(p.x * 3.1 + p.z * 2. - t * 1.2) * .028 + sin(p.x * 6.3 - p.z * 4. + t * 1.7) * .013) * smoothstep(-2.4, -.4, p.z), 0.);
}
// Other kinds of movement: 1 flying outward, 2 pulses of light, 3 drifting, 4 waving, 5 turning like a wheel
vec3 act(vec3 p, float kind, out float glow) {
  glow = 1.;
  if (kind > 7.5) return p; // 8: solid, so the far side is dimmed below
  if (kind > .5 && kind < 1.5) { float l = max(length(p.xy), .001), n = mod(l + t * .8, 2.6); n = n * n / 2.6; glow = smoothstep(0., .5, n); return p * (n / l); }
  if (kind > 1.5 && kind < 2.5) glow = .62 + 1.1 * pow(.5 + .5 * sin(p.y * 4. + t * 2.6 + p.x * 1.7), 6.);
  if (kind > 2.5 && kind < 3.5) return p + vec3(sin(t * .7 + p.z * 5.) * .05, sin(t * 1.4 + p.x * 3. + p.z * 7.) * .022, 0.);
  if (kind > 3.5 && kind < 4.5) return p + vec3(sin(p.y * 3. + t * 1.1) * .018, sin(p.x * 3.4 - t * 1.5) * .03, 0.);
  if (kind > 6.5) {
    // City: every eighth dot is a car, and anything below the street is a reflection on the water
    if (mod(i, 8.) < .5) { float way = mod(i, 32.) < 16. ? -1. : 1., v = way * t * (.05 + .035 * mod(floor(i / 32.), 3.)); return mod(i, 16.) > 7.5 ? vec3(mod(p.x + 2.8 + v, 5.6) - 2.8, p.yz) : vec3(p.xy, mod(p.z + 1.9 + v, 2.36) - 1.9); }
    if (p.y < -.505) { float deep = -.5 - p.y; glow = .7 + .5 * sin(p.y * 95. + t * 1.7 + sin(p.x * 7.) * 2.); return p + vec3(sin(p.y * 70. + t * 2.1) * (.003 + deep * .018), 0., 0.); }
    return p;
  }
  if (kind > 5.5) {
    // Black hole: the disk orbits, faster close in, and shines on the side coming toward you. Light bent around the hole has z = 0.
    if (p.z == 0.) { float l = length(p.xy); glow = l > 1. ? 1. : mix(1.5, .6, .5 + .5 * p.x / l) * (.8 + .3 * sin(atan(p.y, abs(p.x)) * 5. - t * 1.6 + l * 60.)); return p; }
    float l = length(p.xz), r = t * .3 / pow(l, 1.5), c = cos(r), s = sin(r); vec3 q = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
    glow = mix(1.7, .38, .5 + .5 * q.x / l) * (q.z < 0. ? smoothstep(.42, .66, abs(q.x)) : 1.); return q;
  }
  if (kind > 4.5) { float r = t * .07, c = cos(r), s = sin(r); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
  return p;
}
void main() {
  float ga, gb; vec3 pa = act(sail(a, boatA), kindA, ga), pb = act(sail(b, boatB), kindB, gb), p = mix(pa, pb, ease) * (1. + sin(i * 12.9 + t * 9.) * heat);
  float mixed = ease, bang = 0.; vec3 hot = vec3(1., .42, .16);
  if (blast > .5 && morph < 1.) {
    // Everything falls into one point, blows apart, then gathers into the next shape
    float a = 6.28318 * fract(mod(i, 1021.) * .618034), h = fract(mod(i, 1447.) * .754878) * 2. - 1., r = fract(mod(i, 1999.) * .56984), pick = mod(i, 20.), far = .7 + .6 * r * r, u = max(0., morph - .14); float hue = mod(i, 211.); hot = hue < 95. ? vec3(1., .4, .14) : hue < 150. ? vec3(1., .22, .5) : hue < 185. ? vec3(.62, .36, 1.) : vec3(.25, .75, 1.);
    if (pick < 5.) { h *= .03; far = 1.5 + .3 * r; } else if (pick < 13.) { float id = mod(i, 211.); a = 6.28318 * fract(id * .618034); h = fract(id * .754878) * 2. - 1.; far = .1 + 2.1 * r; }
    float w = sqrt(1. - h * h); vec3 way = vec3(cos(a) * w, h, sin(a) * w); if (pick < 5.) way.y += way.x * .3;
    float fall = min(1., morph / .14); mixed = smoothstep(.44, .88, morph + (r - .5) * .12);
    p = morph < .14 ? pa * (1. - fall * fall * fall) : mix(way * far * (1. - exp(-u * 9.)) * (1. + u * .35), pb, mixed); bang = morph < .14 ? fall * fall * .5 : (1. - mixed) * exp(-u * 3.4);
    if (blast > 1.5) { mixed = smoothstep(.17, .66, morph + (r - .5) * .1); bang = 0.; if (morph >= .14) p = mix(way * (.12 + 1.25 * r) * (1. - exp(-u * 6.)), pb, mixed); } // the quiet version: out of the point and straight into the name
  }
  float sw = blast > .5 ? 0. : sin(morph * 3.14159) * .2 * sin(i * 1.7), X = p.x * rot.x - p.z * rot.y, Z = p.x * rot.y + p.z * rot.x, z = p.y * rot.w + Z * rot.z, q = 1. / (1. - z * k);
  vec2 at = vec2(o.x + (X + sw) * S * q, o.y - (p.y * rot.z - Z * rot.w + sw * cos(i)) * S * q);
  float far = mix(step(7.5, kindA), step(7.5, kindB), mixed) * (1. - smoothstep(-.3, .02, z)) * .88;
  gl_Position = vec4(at.x / R.x * 2. - 1., 1. - at.y / R.y * 2., -z * .3, 1.);
  gl_PointSize = max(1., size * d * (.95 + z * .3) * q);
  col = vec4(mix(mix(ca, cb, mixed), mix(hot, vec3(1., .95, .85), bang * bang * bang), min(1., bang * 2.6)), mix(step(i, na), step(i, nb), mixed) * mix(clamp(.55 + z * .55, .08, 1.), 1., level) * alpha * (1. - far) * mix(ga, gb, mixed) * (1. + bang * .8));
}`;
const FRAG = 'precision mediump float; varying vec4 col; void main() { gl_FragColor = col; }';
const MESH_VERT = `precision highp float;
attribute vec3 p; attribute vec2 uv;
uniform float S, k; uniform vec2 o, R; uniform vec4 rot;
varying vec2 at; varying float z;
void main() {
  float X = p.x * rot.x - p.z * rot.y, Z = p.x * rot.y + p.z * rot.x; z = p.y * rot.w + Z * rot.z; float q = 1. / (1. - z * k);
  gl_Position = vec4((o.x + X * S * q) / R.x * 2. - 1., 1. - (o.y - (p.y * rot.z - Z * rot.w) * S * q) / R.y * 2., -z * .3 + .004, 1.); at = uv;
}`;
const MESH_FRAG = `precision mediump float; varying vec2 at; varying float z; uniform sampler2D words; uniform float worded, alpha; uniform vec3 tint;
void main() { gl_FragColor = worded > .5 ? vec4((texture2D(words, at).rgb + .035) * (.1 + .95 * smoothstep(-.7, .75, z)), alpha) : vec4(tint * at.x * smoothstep(.87, 1., alpha), 1.); }`;

/** Returns null when this computer can't do it, so the plain drawing is used instead. */
export function createPoints(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const build = (vert, frag) => {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'The picture could not be drawn.');
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, at: (name) => gl.getAttribLocation(p, name) };
  };
  let dots, mesh;
  try { dots = build(VERT, FRAG); mesh = build(MESH_VERT, MESH_FRAG); } catch { return null; }
  const buffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const order = buffer(Float32Array.from({ length: DENSE }, (_, i) => i)), kept = new Map();
  // Every form gets the same number of dots here, so any form can turn into any other. Spare dots sit on top of the used ones.
  const fill = (from, Type, room) => { const all = new Type(room * 3); all.set(from); for (let at = from.length; at < all.length; at *= 2) all.copyWithin(at, 0, at); return all; };
  // Forms are sent to the graphics card once and dropped when they're no longer on screen.
  const load = (form, room) => {
    const old = kept.get(form);
    if (old && old.room < room) { gl.deleteBuffer(old.p); gl.deleteBuffer(old.c); old.p = buffer(fill(form.p, Float32Array, room)); old.c = buffer(fill(form.c, Uint8Array, room)); old.room = room; }
    if (!old) {
      const k = { room, p: buffer(fill(form.p, Float32Array, room)), c: buffer(fill(form.c, Uint8Array, room)) };
      if (form.solid) { k.solid = buffer(form.solid); k.count = form.solid.length / 5; }
      if (form.words) { k.words = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, k.words); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, form.words); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      kept.set(form, k);
    }
    return kept.get(form);
  };
  const feed = (prog, name, buf, size, type = gl.FLOAT, unit = false, stride = 0, skip = 0) => { const at = prog.at(name); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, unit, stride, skip); };
  let lost = false, sea; // made the first time a ship is shown
  const smooth = (a, b, x) => { const n = Math.min(1, Math.max(0, (x - a) / (b - a))); return n * n * (3 - 2 * n); };
  canvas.addEventListener('webglcontextlost', () => { lost = true; });

  return {
    get lost() { return lost; },
    /** Makes the ship's dots ahead of time, so the first look at it doesn't stutter. */
    warm() { if (sea === undefined) sea = createSea(gl, build, buffer); sea?.sprinkle(); },
    draw(v, prev, form) {
      const w = Math.round(v.W * v.d), h = Math.round(v.H * v.d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const room = Math.max(MAX, prev.n, form.n), A = load(prev, room), B = load(form, room);
      for (const [f, k] of kept) if (f !== prev && f !== form) { for (const b of [k.p, k.c, k.solid]) if (b) gl.deleteBuffer(b); if (k.words) gl.deleteTexture(k.words); kept.delete(f); }
      // The dots gather first, then the detailed ship fades up behind them and they let go. Leaving runs the other way.
      const scene = form.scene ?? prev.scene; if (scene && sea === undefined) sea = createSea(gl, build, buffer);
      const shown = !scene || !sea ? 0 : form.scene ? smooth(0.35, 0.8, v.ease) : 1 - smooth(0, 0.4, v.ease), veil = !scene || !sea ? 1 : form.scene ? 1 - smooth(0.72, 1, v.ease) : smooth(0, 0.3, v.ease);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND);
      const common = ({ u }) => { gl.uniform1f(u.S, v.S); gl.uniform1f(u.k, v.k); gl.uniform2f(u.o, v.cx, v.cy); gl.uniform2f(u.R, v.W, v.H); gl.uniform4f(u.rot, v.c, v.s, v.ct, v.st); };
      if (shown > 0) sea.draw(v, scene, shown);
      if (veil <= 0) return;
      const surface = B.solid && (form.words || v.ease > 0.93);
      if (surface) {
        gl.useProgram(mesh.p); common(mesh); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform3fv(mesh.u.tint, form.tint ?? [1, 1, 1]); gl.uniform1f(mesh.u.worded, form.words ? 1 : 0); gl.uniform1f(mesh.u.alpha, v.ease * v.ease);
        if (B.words) gl.bindTexture(gl.TEXTURE_2D, B.words);
        feed(mesh, 'p', B.solid, 3, gl.FLOAT, false, 20, 0); feed(mesh, 'uv', B.solid, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, B.count);
        gl.disableVertexAttribArray(mesh.at('p')); gl.disableVertexAttribArray(mesh.at('uv'));
      } else gl.disable(gl.DEPTH_TEST);
      gl.useProgram(dots.p); common(dots); gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, form.paint ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      gl.uniform4fv(dots.u.boatA, prev.boat ?? [0, 0, 0, 0]); gl.uniform4fv(dots.u.boatB, form.boat ?? [0, 0, 0, 0]);
      const lerp = (key) => prev[key] + (form[key] - prev[key]) * v.ease;
      for (const [name, value] of Object.entries({ kindA: prev.kind ?? 0, kindB: form.kind ?? 0, ease: v.ease, morph: v.morph, blast: v.blast, d: v.d, size: lerp('size') * (form.paint ? Math.max(0.8, v.S / 235) : 1), na: prev.n - 1, nb: form.n - 1, heat: v.heat * 0.02, t: v.clock % 6000, alpha: lerp('alpha') * veil, level: form.flat ? 1 : form.level ?? 0 })) gl.uniform1f(dots.u[name], value);
      feed(dots, 'a', A.p, 3); feed(dots, 'b', B.p, 3); feed(dots, 'ca', A.c, 3, gl.UNSIGNED_BYTE, true); feed(dots, 'cb', B.c, 3, gl.UNSIGNED_BYTE, true); feed(dots, 'i', order, 1);
      gl.drawArrays(gl.POINTS, 0, Math.max(prev.n, form.n));
      for (const n of ['a', 'b', 'ca', 'cb', 'i']) gl.disableVertexAttribArray(dots.at(n));
      gl.depthMask(true);
    },
  };
}
