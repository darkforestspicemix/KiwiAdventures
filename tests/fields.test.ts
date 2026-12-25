import { describe, expect, it, vi } from 'vitest';

const played: string[] = [];
vi.mock('../src/audio/sfx', () => ({ sfx: { play: (name: string) => void played.push(name) } }));

import { CORNSNAKE, FIELDS, FIELDS_MIX, GRASSHOPPER, LADYBIRD, MOST_AT_ONCE, PACK_KINDS, PHEASANT, SANDLIZARD, WEAPONS, type EnemyKind } from '../src/config/balance';
import { CHAPTERS, kitOf } from '../src/config/chapters';
import { GALLERY } from '../src/config/gallery';
import { BOUNTIES } from '../src/config/modes';
import type { Enemy } from '../src/entities/Enemy';
import { FieldsHazard } from '../src/hazards/FieldsHazard';
import type { Ground, HazardHost } from '../src/hazards/Hazard';
import { gentleMix } from '../src/systems/crawlers';
import { grownAt, ringWithGaps, rolled, sow } from '../src/systems/fields';
import { Fields } from '../src/weapons/Fields';

const fields = CHAPTERS.find((c) => c.id === 'fields')!;
const OWN: EnemyKind[] = ['grasshopper', 'ladybird', 'sandlizard', 'cornsnake'];

/** Stands in for anything Phaser draws. */
const thing = (): never => {
  const o: Record<string, unknown> = { width: 64, alpha: 0, scaleX: 1, active: true };
  const p: unknown = new Proxy(o, { get: (t, k) => (k === 'destroy' ? () => void (t.active = false) : k in t ? t[k as string] : () => p) });
  return p as never;
};
const scene = { add: { image: thing, graphics: thing } } as never;
const lots = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('the Summer Fields', () => {
  it('is one of the last maps, and three ways lead there', () => {
    const me = CHAPTERS.indexOf(fields);
    expect(fields).toMatchObject({ stage: 2, next: [] });
    expect(CHAPTERS.filter((c) => c.next?.includes(me)).map((c) => c.id).sort()).toEqual(['geysers', 'meadow', 'swamp']);
  });

  it('has its own three weapons and boss', () => {
    expect(fields.mainWeapon).toBe(WEAPONS.popper);
    expect(kitOf(fields)).toMatchObject({ second: WEAPONS.scythe, heavy: WEAPONS.poppyBomb });
    expect(fields.boss).toBe('pheasant');
  });

  it('brings its predators one wave at a time, each with a hint', () => {
    const mine = OWN.map((k) => FIELDS_MIX.find((m) => m.kind === k)!);
    expect(new Set(mine.map((m) => m.fromWave)).size).toBe(OWN.length);
    for (const m of mine) expect(m.hint).toBeTruthy();
    for (const k of OWN) expect(MOST_AT_ONCE[k]).toBeLessThanOrEqual(PACK_KINDS.includes(k) ? 12 : 6);
  });

  it('puts them in the gallery and on wanted posters', () => {
    const posters = BOUNTIES[CHAPTERS.indexOf(fields)];
    expect(posters).toHaveLength(3);
    for (const p of posters) expect(OWN).toContain(p.kind);
    for (const k of [...OWN, 'pheasant']) expect(GALLERY.map((g) => g.id)).toContain(k);
  });

  it('spares those who switched creepy-crawlies off', () => {
    const kinds = gentleMix(FIELDS_MIX, false).map((m) => m.kind);
    expect(kinds).not.toContain('grasshopper');
    expect(kinds).not.toContain('ladybird');
    expect(kinds.length).toBeGreaterThan(1);
  });

  it('warns before every attack, and leaves everyone open afterwards', () => {
    for (const ms of [GRASSHOPPER.leapWaitMs, LADYBIRD.openMs, SANDLIZARD.biteWarnMs, CORNSNAKE.coilMs, ...Object.values(PHEASANT.windupMs), PHEASANT.flutterMs]) expect(ms).toBeGreaterThan(400);
    for (const ms of [GRASSHOPPER.restMs, LADYBIRD.restMs, SANDLIZARD.tiredMs, CORNSNAKE.tiredMs, PHEASANT.windedMs, PHEASANT.crashMs]) expect(ms).toBeGreaterThan(800);
  });
});

describe('fields maths', () => {
  it('leaves ways through every ring of feathers, wherever it is turned', () => {
    const { fanFeathers: n, fanGaps, fanGapFeathers } = PHEASANT;
    for (const turn of [0, 0.55, 2]) {
      const ring = ringWithGaps(n, fanGaps, fanGapFeathers, turn).sort((a, b) => a - b);
      const steps = ring.map((a, i) => (i ? a - ring[i - 1] : a + Math.PI * 2 - ring[ring.length - 1]));
      expect(steps.filter((s) => s > (3 * Math.PI * 2) / n)).toHaveLength(fanGaps);
    }
  });

  it('sows a patch close, and keeps inside it', () => {
    const at = { x: 500, y: 400, r: 100 };
    const tufts = sow(at, FIELDS.tuftPx, lots());
    expect(tufts.length).toBeGreaterThan(30);
    for (const q of tufts) expect(Math.hypot(q.x - 500, q.y - 400)).toBeLessThanOrEqual(100);
  });

  it('lets mown grain lie for a while, then shoot up', () => {
    expect(grownAt(0, null, 1000, 200)).toBe(1);
    expect(grownAt(900, 0, 1000, 200)).toBe(0);
    expect(grownAt(1100, 0, 1000, 200)).toBeCloseTo(0.5);
    expect(grownAt(5000, 0, 1000, 200)).toBe(1);
  });

  it('rolls a bale fast at first, then slower, and stops', () => {
    const far = (ms: number) => rolled(ms, FIELDS.baleSpeed, FIELDS.baleMs);
    expect(far(200) - far(0)).toBeGreaterThan(far(FIELDS.baleMs) - far(FIELDS.baleMs - 200));
    expect(far(FIELDS.baleMs)).toBeGreaterThan(300);
    expect(far(9999)).toBe(far(FIELDS.baleMs));
  });
});

describe('grain and bales', () => {
  const setUp = () => {
    const kiwi = { x: 1200, y: 800 };
    const enemy = { x: 0, y: 0, active: true, stats: { radius: 14 }, lift: 0, untargetable: false, flies: false, crack: vi.fn(), shock: vi.fn(), setPosition: vi.fn() };
    const state = { now: 1000, shots: [] as { x: number; y: number; rotation: number; texture?: { key: string } }[], call: 0, hurt: 0 };
    const host = { scene, get now() { return state.now; }, kiwi, fighting: false, enemies: () => [enemy as unknown as Enemy], shots: () => state.shots, hurtEnemy: (_: Enemy, n: number) => void (state.hurt += n), chargeCall: (n: number) => void (state.call += n), blocked: () => false, emit: vi.fn(), play: vi.fn(), announce: vi.fn() };
    const ground: Ground = { rng: lots(7), spawn: { ...kiwi }, clear: () => true } as unknown as Ground;
    const hazard = new FieldsHazard(host as unknown as HazardHost, ground);
    const step = (ms: number) => {
      for (const end = state.now + ms; state.now < end; ) {
        state.now += 16;
        hazard.update(state.now);
      }
    };
    return { kiwi, enemy, state, hazard, step };
  };

  it('holds back whoever wades in, until it is mown, and gives breath for the Kiwi Call', () => {
    const { hazard, state, step } = setUp();
    const at = hazard.describe().grain![40];
    expect(hazard.speedAt(at)).toBe(FIELDS.speedMul);
    hazard.onBlast(at, 90);
    expect(hazard.speedAt(at)).toBe(1);
    expect(state.call).toBeGreaterThan(2);
    step(FIELDS.regrowMs + FIELDS.sproutMs + 50);
    expect(hazard.speedAt(at)).toBe(FIELDS.speedMul);
  });

  it('falls to the Scythe, but not to other shots', () => {
    const { hazard, state } = setUp();
    const at = hazard.describe().grain![40];
    state.shots = [{ ...at, rotation: 0, texture: { key: 'grain' } }];
    hazard.update(state.now);
    expect(hazard.view().grain![40]).toBe(1);
    state.shots = [{ ...at, rotation: 0, texture: { key: 'scythe' } }];
    hazard.update(state.now);
    expect(hazard.view().grain![40]).toBe(0);
  });

  it('rolls a bale the way it was shot, over a predator once, and brings a new one', () => {
    const { hazard, state, enemy, step } = setUp();
    const { x, y } = hazard.view().bales![0];
    Object.assign(enemy, { x: x + 120, y });
    state.shots = [{ x: x - 20, y, rotation: 0 }];
    step(20);
    state.shots = [];
    step(FIELDS.baleMs);
    expect(state.hurt).toBe(FIELDS.baleDamage);
    expect(enemy.shock).toHaveBeenCalledTimes(1);
    expect(hazard.view().bales![0].size).toBe(0);
    step(FIELDS.newBaleMs + 500);
    expect(hazard.view().bales![0]).toMatchObject({ x, y, size: 1 });
  });

  it('keeps grain and bales off the spot where the kiwi starts', () => {
    const { hazard, kiwi } = setUp();
    expect(hazard.speedAt(kiwi)).toBe(1);
    for (const b of hazard.view().bales!) expect(Math.hypot(b.x - kiwi.x, b.y - kiwi.y)).toBeGreaterThan(150);
    expect(hazard.view().bales!.length).toBe(FIELDS.bales);
  });
});

describe('the Poppy Bomb', () => {
  it('is thrown, opens at once as wide as it hits, and sends everyone to sleep', () => {
    const { bloom, flightMs, blastRadius, sleepMs } = WEAPONS.poppyBomb;
    expect(flightMs).toBeLessThan(600);
    expect(sleepMs).toBeGreaterThan(2000);
    const f = new Fields(scene, () => undefined, () => undefined, () => undefined);
    f.addStand('poppy', { x: 0, y: 0 }, bloom.ms, 0, { growTo: bloom.growTo });
    const size = (now: number) => (f.update(now, 16, [] as Enemy[]), f.views()[0]?.size);
    expect(size(140)).toBeCloseTo(bloom.growTo, 0);
    expect(size(bloom.ms)).toBeUndefined();
    expect((52 / 2) * bloom.growTo).toBeGreaterThan(blastRadius * 0.8);
  });
});
