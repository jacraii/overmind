// The live view. The core is the shared board and agents orbit it.
// Beams and bursts are real events. The slow drift is decoration.
const COLORS = { claude: '#7de2ff', astra: '#b79bff', practice: '#9aa3c7' };
const STATUS = { next: '#ff4d97', doing: '#7de2ff', done: '#6ff0b6' };
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function createStage(canvas) {
  const g = canvas.getContext('2d');
  const points = Array.from({ length: 2600 }, (_, i) => {
    const y = 1 - (i / 2599) * 2, a = i * 2.399963, r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  let agents = [], items = [], sparks = [], energy = 0, W = 0, H = 0, last = 0, spin = 0, orbit = 0;
  const spots = new Map();

  function size() {
    const box = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    W = box.width; H = box.height;
    canvas.width = W * d; canvas.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    if (still.matches) draw(0);
  }

  function draw(dt) {
    if (!W || !H) return;
    g.clearRect(0, 0, W, H);
    const wide = W > 640, big = wide && H > 560, cx = W * (big ? 0.55 : 0.62), cy = H * (wide ? 0.52 : 0.56);
    const R = Math.min(H * (wide ? 0.31 : 0.2), W * 0.19), rx = Math.min(R * 1.95, W - cx - (big ? 230 : 60)), ry = Math.min(R * 1.4, H - cy - (big ? 116 : wide ? 78 : 48));
    const busy = agents.some((a) => a.status === 'working');
    energy += ((busy ? 1 : 0) - energy) * Math.min(1, dt * 2);
    spin += dt * (0.12 + energy * 0.5);
    orbit += dt * 0.05;

    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.3);
    glow.addColorStop(0, `rgba(255,64,150,${0.5 + energy * 0.25})`);
    glow.addColorStop(0.5, 'rgba(110,60,255,.3)');
    glow.addColorStop(1, 'rgba(60,20,160,0)');
    g.fillStyle = glow;
    g.fillRect(cx - R * 2.3, cy - R * 2.3, R * 4.6, R * 4.6);

    const s = Math.sin(spin), c = Math.cos(spin);
    const at = ([x, y, z], k = 1) => { const X = x * c - z * s, Z = x * s + z * c; return [cx + X * R * k, cy + y * R * k, Z]; };
    g.globalCompositeOperation = 'lighter';
    for (const p of points) {
      const wave = Math.sin(p[1] * 5 + spin * 4) * Math.cos(p[0] * 4 - spin * 3) * (0.07 + energy * 0.14);
      const [x, y, z] = at(p, 1 + wave), depth = (z + 1) / 2;
      g.globalAlpha = 0.18 + depth * 0.82;
      g.fillStyle = `hsl(${285 + p[1] * 62 + wave * 260} 100% ${58 + depth * 14}%)`;
      const d = (0.8 + depth * 1.5) * Math.max(1, R / 130);
      g.fillRect(x - d / 2, y - d / 2, d, d);
    }
    g.globalCompositeOperation = 'source-over';
    // One bright marker for every real item on the board.
    items.forEach((item, i) => {
      const [x, y, z] = at(points[(i * 137 + 71) % points.length], 1.06);
      g.globalAlpha = z > 0 ? 1 : 0.25;
      g.fillStyle = STATUS[item.status];
      g.beginPath(); g.arc(x, y, z > 0 ? 4 : 2.5, 0, 7); g.fill();
    });

    g.globalAlpha = 0.5; g.strokeStyle = '#4b3a9c'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.stroke();

    agents.forEach((a, i) => {
      const t = orbit + (i / agents.length) * Math.PI * 2 - 0.5;
      const x = cx + Math.cos(t) * rx, y = cy + Math.sin(t) * ry, color = a.status === 'waiting' ? '#ffc24b' : COLORS[a.id] ?? '#fff', off = a.status === 'off';
      spots.set(a.id, { x, y, color });
      if (a.status === 'working' || a.status === 'waiting') {
        g.globalAlpha = 0.55; g.strokeStyle = color; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
      }
      const r = Math.max(9, R * 0.13);
      if (a.status === 'waiting') {
        const pulse = still.matches ? 0.4 : (performance.now() / 1100) % 1;
        g.globalAlpha = 1 - pulse; g.lineWidth = 3; g.strokeStyle = color;
        g.beginPath(); g.arc(x, y, r + pulse * 24, 0, 7); g.stroke();
      }
      g.globalAlpha = off ? 0.6 : 1; g.lineWidth = 2; g.strokeStyle = color; g.fillStyle = off ? '#0e0930' : color;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.font = `700 ${Math.min(24, Math.max(14, R * 0.15))}px Saira`; g.textAlign = 'center'; g.fillStyle = off ? '#b3a8e0' : '#f1edff';
      const half = g.measureText(a.name).width / 2 + 8;
      g.fillText(a.name, Math.min(Math.max(x, half), W - half), y + r + Math.max(16, R * 0.17));
    });

    sparks = sparks.filter((k) => (k.t += dt * 1.3) < 1);
    for (const k of sparks) {
      const from = spots.get(k.id); if (!from) continue;
      const t = k.inward ? k.t : 1 - k.t;
      g.globalAlpha = Math.sin(k.t * Math.PI); g.fillStyle = from.color;
      g.beginPath(); g.arc(from.x + (cx - from.x) * t + k.dx * Math.sin(k.t * 3.14), from.y + (cy - from.y) * t + k.dy * Math.sin(k.t * 3.14), 2.6, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  function frame(now) {
    if (still.matches) return;
    if (!document.hidden) draw(Math.min((now - last) / 1000, 0.05));
    last = now;
    requestAnimationFrame(frame);
  }
  new ResizeObserver(size).observe(canvas);
  still.addEventListener('change', () => (still.matches ? draw(0) : requestAnimationFrame(frame)));
  document.fonts.load('700 16px Saira').then(size);
  requestAnimationFrame(frame);

  return {
    update(a, i) { agents = a; items = i.slice(-40); if (still.matches) draw(0); },
    pulse({ agentId, kind }) {
      if (still.matches) return;
      const inward = kind === 'board' || kind === 'edit' || kind === 'review';
      for (let n = 0; n < 16; n++) sparks.push({ id: agentId, inward, t: -n * 0.035, dx: (Math.random() - 0.5) * 34, dy: (Math.random() - 0.5) * 34 });
    },
  };
}
export const agentColor = (id) => COLORS[id] ?? '#f1edff';
