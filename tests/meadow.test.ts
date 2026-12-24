import { describe, expect, it, vi } from 'vitest';

const played: string[] = [];
vi.mock('../src/audio/sfx', () => ({ sfx: { play: (name: string) => void played.push(name) } }));

import { ANT, BEE, HORNET, MEADOW, MEADOW_MIX, MILLIPEDE, MOST_AT_ONCE, PACK_KINDS, WEAPONS, type EnemyKind } from '../src/config/balance';
import { CHAPTERS, kitOf } from '../src/config/chapters';
import { GALLERY } from '../src/config/gallery';
import { BOUNTIES } from '../src/config/modes';
import type { Enemy } from '../src/entities/Enemy';
import { gentleMix } from '../src/systems/crawlers';
import { beatOf, nectarAt, steer } from '../src/systems/meadow';
import { Fields } from '../src/weapons/Fields';

const meadow = CHAPTERS.find((c) => c.id === 'meadow')!;
const OWN: EnemyKind[] = ['ant', 'bee', 'millipede'];

/** Stands in for anything Phaser draws. */
const thing = (): never => {
  const o: Record<string, unknown> = { width: 64, alpha: 0, scaleX: 1, active: true };
  const p: unknown = new Proxy(o, { get: (t, k) => (k === 'destroy' ? () => void (t.active = false) : k in t ? t[k as string] : () => p) });
  return p as never;
};
const scene = { add: { image: thing, graphics: thing } } as never;

describe('the Spring Meadow', () => {
  it('can be reached from the bush, and leads on to the last maps', () => {
    expect(CHAPTERS[0].next).toContain(CHAPTERS.indexOf(meadow));
    for (const c of meadow.next!) expect(CHAPTERS[c].stage).toBe(meadow.stage + 1);
  });

  it('has its own three weapons and boss', () => {
    expect(meadow.mainWeapon).toBe(WEAPONS.dandelion);
    expect(kitOf(meadow)).toMatchObject({ second: WEAPONS.snapdragon, heavy: WEAPONS.sunflower });
    expect(meadow.boss).toBe('hornet');
  });

  it('brings bees, ants and centipedes one wave at a time, each with a hint', () => {
    const mine = OWN.map((k) => MEADOW_MIX.find((m) => m.kind === k)!);
    expect(new Set(mine.map((m) => m.fromWave)).size).toBe(OWN.length);
    for (const m of mine) expect(m.hint).toBeTruthy();
    for (const k of OWN) expect(MOST_AT_ONCE[k]).toBeLessThanOrEqual(PACK_KINDS.includes(k) ? 12 : 6);
  });

  it('puts them in the gallery and on wanted posters', () => {
    const wanted = Object.values(BOUNTIES).flat().map((b) => b.kind);
    for (const k of OWN) expect(wanted).toContain(k);
    for (const k of [...OWN, 'hornet']) expect(GALLERY.map((g) => g.id)).toContain(k);
  });

  it('spares those who switched creepy-crawlies off, and still has someone to fight', () => {
    const kinds = gentleMix(MEADOW_MIX, false).map((m) => m.kind);
    for (const k of OWN) expect(kinds).not.toContain(k);
    expect(kinds.length).toBeGreaterThan(1);
  });

  it('warns before every attack', () => {
    for (const ms of [BEE.aimMs, MILLIPEDE.curlMs, ...Object.values(HORNET.windupMs), HORNET.climbMs]) expect(ms).toBeGreaterThan(400);
  });

  it('leaves everyone who attacks open afterwards', () => {
    expect(BEE.spentMs).toBeGreaterThan(1500);
    expect(MILLIPEDE.bellyMul).toBeGreaterThan(1);
    expect(HORNET.stuckMs).toBeGreaterThan(1500);
    expect(ANT.alarmMul).toBeLessThan(1.6);
  });
});

describe('meadow maths', () => {
  it('has the whole swarm on the same beat', () => {
    const beat = 7 * BEE.beatMs;
    expect(beatOf(beat - 1, BEE.beatMs)).toBe(6);
    expect(beatOf(beat, BEE.beatMs)).toBe(7);
    expect(beatOf(beat + BEE.beatMs - 1, BEE.beatMs)).toBe(7);
  });

  it('turns a seed toward its target, but not faster than the wind allows', () => {
    const at = { x: 0, y: 0 };
    expect(steer(0, at, { x: 0, y: 100 }, 1, 100)).toBeCloseTo(0.1);
    expect(steer(0, at, { x: 0, y: -100 }, 1, 100)).toBeCloseTo(-0.1);
    expect(steer(0, at, { x: 100, y: 1 }, 9, 100)).toBeCloseTo(0.01, 3);
    expect(steer(3.1, at, { x: -100, y: -10 }, 1, 100)).toBeGreaterThan(3.1); // the short way round
  });

  it('fills a nectar bell again after a drink', () => {
    expect(nectarAt(5000, null, MEADOW.refillMs)).toBe(1);
    expect(nectarAt(5000, 5000, MEADOW.refillMs)).toBe(0);
    expect(nectarAt(5000 + MEADOW.refillMs / 2, 5000, MEADOW.refillMs)).toBeCloseTo(0.5);
    expect(nectarAt(5000 + 3 * MEADOW.refillMs, 5000, MEADOW.refillMs)).toBe(1);
  });
});

describe('the Sunflower', () => {
  const { lureMs, growTo, flightMs, blastRadius } = WEAPONS.sunflower;

  it('shoots up as soon as it lands, and is full-grown just before it bursts', () => {
    const fields = new Fields(scene, () => undefined, () => undefined, () => undefined);
    fields.addStand('sunflower', { x: 0, y: 0 }, lureMs, 0, { growTo });
    const size = (now: number) => (fields.update(now, 16, [] as Enemy[]), fields.views()[0]?.size);
    expect(size(0)).toBeCloseTo(1);
    expect(size(lureMs / 2)).toBeGreaterThan(growTo * 0.6);
    expect(size(lureMs * 0.8)).toBeCloseTo(growTo);
    expect(size(lureMs - 1)).toBeCloseTo(growTo);
    expect(size(lureMs)).toBeUndefined(); // gone: this is when the blast comes
    expect(played).toContain('bloom');
  });

  it('is quick about it, and looks about as wide as it hits', () => {
    expect(flightMs + lureMs).toBeLessThan(1000);
    expect((52 / 2) * growTo).toBeGreaterThan(blastRadius * 0.8);
    expect((52 / 2) * growTo).toBeLessThanOrEqual(blastRadius);
  });
});
