import { describe, expect, it } from 'vitest';
import { ENEMIES, WEAPONS, type EnemyKind } from '../src/config/balance';
import type { Enemy } from '../src/entities/Enemy';
import { Lanterns } from '../src/weapons/Lanterns';

const thing = (x = 0, y = 0): unknown => new Proxy({ x, y, width: 10 }, { get: (o, k, self) => (k in o ? o[k as 'x'] : () => self) });
const scene = { add: { image: thing, circle: thing } } as never;
const animal = (kind: EnemyKind, x: number) => {
  const e = { x, y: 0, active: true, untargetable: false, stats: ENEMIES[kind], drag: (dx: number, dy: number) => ((e.x += dx), (e.y += dy)) };
  return e as unknown as Enemy;
};

describe('the Glow-worm Lantern', () => {
  const { blastRadius: r, lureMs, suckPxPerSec } = WEAPONS.lantern;

  it('drags whoever is in its circle to the middle before it bursts, and nobody else', () => {
    const l = new Lanterns(scene);
    const [edge, slow, near] = [animal('skitter', r - 2), animal('spider', r - 2), animal('skitter', r + 3)];
    l.add({ x: 0, y: 0 }, lureMs, r, suckPxPerSec);
    expect(l.lureFor(edge)).toEqual({ x: 0, y: 0 });
    expect(l.lureFor(near)).toBeNull();
    for (let t = 0; t < lureMs; t += 16) l.update(t, 16, [edge, slow, near]);
    expect(Math.hypot(edge.x, edge.y)).toBeLessThan(15);
    expect(Math.hypot(slow.x, slow.y)).toBeLessThan(30);
    expect(near.x).toBe(r + 3);
    l.update(lureMs, 16, []);
    expect(l.views()).toHaveLength(0);
  });

  it('goes off quickly', () => {
    expect(lureMs).toBeLessThan(1000);
  });
});
