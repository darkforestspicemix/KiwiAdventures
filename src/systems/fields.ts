import type { Vec2 } from './movement';

/** Maths for the Summer Fields. Phaser-free, so it can be tested. */

/** `n` directions all round, without `missing` in a row at each of `gaps` evenly spread places. The first gap is centred on `turn`. */
export function ringWithGaps(n: number, gaps: number, missing: number, turn: number): number[] {
  const step = (Math.PI * 2) / n;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * step;
    let hole = false;
    for (let g = 0; g < gaps; g++) {
      const d = a - (g / gaps) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < (missing * step) / 2 - 1e-6 + (missing % 2 ? 0 : step * 1e-3)) hole = true;
    }
    if (!hole) out.push(a + turn);
  }
  return out;
}

/** Where the tufts of a round patch stand: close together, though not in rows. */
export function sow(patch: Vec2 & { r: number }, gap: number, rng: () => number): Vec2[] {
  const out: Vec2[] = [];
  const n = Math.ceil(patch.r / gap);
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const x = (i + (j % 2 ? 0.5 : 0) + (rng() - 0.5) * 0.45) * gap;
      const y = (j + (rng() - 0.5) * 0.45) * gap * 0.9;
      const edge = patch.r * (0.88 + 0.12 * Math.sin(Math.atan2(y, x) * 3 + patch.x));
      if (Math.hypot(x, y) <= edge) out.push({ x: patch.x + x, y: patch.y + y });
    }
  return out;
}

/** How tall a tuft stands, 0 to 1, that was mown at `at` (null: never): nothing for a while, then up it shoots. */
export const grownAt = (now: number, at: number | null, regrowMs: number, sproutMs: number): number => (at === null ? 1 : Math.min(1, Math.max(0, (now - at - regrowMs) / sproutMs)));

/** How far a bale has rolled after `ms`: fast at first, then slower until it stops at `total`. */
export function rolled(ms: number, speed: number, total: number): number {
  const t = Math.min(1, Math.max(0, ms / total));
  return ((speed * total) / 1000) * (t - (t * t) / 2);
}
