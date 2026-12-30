// Raindrops on the window: they land, join up, and run down once they are heavy enough.
// The cursor gathers them, the way a finger does.

const MAX = 220;
const HEAVY = 7.5;

export function createGlass() {
  const drops = [];
  const data = new Float32Array(MAX * 4);
  let due = 0;

  const covered = (x, y, rects) =>
    rects.some(([l, t, r, b]) => x > l - 14 && x < r + 14 && y > t - 14 && y < b + 14);

  function land(width, height, rects, size) {
    if (drops.length >= MAX) return;
    const x = Math.random() * width;
    const y = Math.random() * (height - 40);
    if (covered(x, y, rects)) return;
    drops.push({ x, y, r: size, v: 0, trail: 0 });
  }

  const newSize = () => 2 + Math.random() ** 2.4 * 6.5;

  return {
    data,
    get count() {
      return drops.length;
    },
    clear() {
      drops.length = 0;
    },
    /** Puts down a settled pane of drops at once, for a still picture. */
    fill(width, height, rects, amount) {
      drops.length = 0;
      const wanted = Math.min(MAX, (width * height * amount) / 6000);
      for (let i = 0; i < wanted * 2 && drops.length < wanted; i++) land(width, height, rects, newSize());
    },
    step(dt, { width, height, rects, amount, wind, pointer }) {
      const room = Math.min(MAX, (width * height) / 2600);
      due += dt * amount * Math.min(46, room * 0.4);
      for (; due > 1; due--) if (drops.length < room) land(width, height, rects, newSize());

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (amount < 0.05) d.r -= dt * 2.6; // drying off

        if (pointer.power > 0.05) {
          const dx = pointer.x - d.x;
          const dy = pointer.y - d.y;
          const far = Math.hypot(dx, dy);
          if (far < 64 && far > 2) {
            const pull = (1 - far / 64) * 190 * dt * Math.min(1, pointer.power);
            d.x += (dx / far) * pull;
            d.y += (dy / far) * pull;
          }
        }

        const heavy = d.r - HEAVY;
        const speed = heavy > 0 ? 50 + heavy * 95 : 0;
        d.v += (speed - d.v) * Math.min(1, dt * 5);
        d.y += d.v * dt;
        d.x += wind * 1.4 * dt * Math.min(1, d.v / 60);
        d.trail += d.v * dt;
        if (d.trail > d.r * 3.2 && drops.length < MAX) {
          d.trail = 0;
          const left = d.r * (0.18 + Math.random() * 0.16);
          drops.push({ x: d.x + (Math.random() - 0.5) * 2, y: d.y - d.r * 1.8, r: left, v: 0, trail: 0 });
          d.r -= left * 0.22;
        }

        const running = d.v > 20;
        if (d.r < 0.7 || d.y - d.r > height || (running && covered(d.x, d.y, rects))) {
          drops.splice(i, 1);
        }
      }

      for (let i = 0; i < drops.length; i++) {
        const a = drops[i];
        for (let k = drops.length - 1; k > i; k--) {
          const b = drops[k];
          const reach = (a.r + b.r) * 0.82;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (dx * dx + dy * dy > reach * reach) continue;
          const [big, small] = a.r >= b.r ? [a, b] : [b, a];
          const r = Math.min(15, Math.cbrt(big.r ** 3 + small.r ** 3));
          Object.assign(a, { x: big.x, y: Math.max(big.y, small.y - small.r), v: Math.max(a.v, b.v), r });
          drops.splice(k, 1);
        }
      }
    },
    write() {
      drops.forEach((d, i) => data.set([d.x, d.y, d.r, Math.min(0.9, d.v / 260)], i * 4));
      return drops.length;
    },
  };
}
