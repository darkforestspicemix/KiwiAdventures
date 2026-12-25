import type Phaser from 'phaser';
import type { SfxName } from '../audio/sfx';
import { WORLD } from '../config/balance';
import type { Difficulty } from '../config/difficulty';
import type { Enemy } from '../entities/Enemy';
import type { Light } from '../systems/behaviours';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView, ViewEvent } from '../view/types';

/** What a map's own dangers may ask of the game scene. */
export interface HazardHost {
  readonly scene: Phaser.Scene;
  readonly kiwi: Vec2;
  readonly now: number;
  readonly difficulty: Difficulty;
  /** A wave is on: only then do rocks fall by themselves. */
  readonly fighting: boolean;
  /** Is this wave about guarding the nest? Raiders don't lie in wait. */
  readonly guarding: boolean;
  enemies(): Enemy[];
  /** Everything the kiwi has fired. */
  shots(): { x: number; y: number; rotation: number; texture?: { key: string } }[];
  hurtKiwi(damage: number): void;
  /** Gives the kiwi some health back. False if it needs none. */
  healKiwi(health: number): boolean;
  hurtEnemy(e: Enemy, damage: number): void;
  /** Breath for the Kiwi Call, out of 100. */
  chargeCall(n: number): void;
  /** Is there a tree or a rock within `r` of here? */
  blocked(x: number, y: number, r: number): boolean;
  /** The way the kiwi is walking, if it is. */
  kiwiHeading(): number | null;
  /** Up in the air with it, to land at `to`. Nothing happens if it can't be hurt just now. */
  tossKiwi(to: Vec2, ms: number, damage: number): void;
  emit(e: ViewEvent): void;
  play(name: SfxName, at?: Vec2, gain?: number): void;
  shake(ms: number, intensity: number): void;
  dust(at: Vec2, radius: number): void;
  /** A golden cloud. */
  pollen(at: Vec2, radius: number): void;
  announce(title: string, hint: string): void;
}

/** Room on the map for its features, decided once from the map's seed. */
export interface Ground {
  rng: () => number;
  spawn: Vec2;
  /** Far enough from every tree and rock? `extra` px more (or less) than a predator needs. */
  clear(x: number, y: number, extra?: number): boolean;
}

/** What makes a map more than a backdrop. Created with the map, asleep until the scene calls update. */
export abstract class Hazard {
  protected told = false;

  constructor(protected host: HazardHost) {}

  /** The parts that never move, for the views. */
  abstract describe(): Partial<MapDescription>;
  abstract update(now: number): void;
  /** What changes from frame to frame, for the views. */
  abstract view(): TerrainView;
  /** A blast, or the Kiwi Call. */
  onBlast(_at: Vec2, _radius: number): void {}
  /** A predator just arrived with the wave, or was called in by a boss. */
  onArrival(_e: Enemy, _called: boolean): void {}
  /** Drops rocks around the kiwi, the first one close (bosses). */
  dropRocks(_n: number): void {}
  /** Less light for a while (bosses). */
  dim(_ms: number): void {}

  /** Pools of light that some fear. */
  lights(): readonly Light[] {
    return [];
  }

  /** How fast one gets along here: 1 on firm ground. */
  speedAt(_at: Vec2): number {
    return 1;
  }
  /** Where the ground or the wind carries whoever stands here, in px/s. Natives know how to walk on it. */
  driftAt(_at: Vec2, _native: boolean): Vec2 | null {
    return null;
  }
  /** The geyser closest to a point (bosses). */
  nearestVent(_to: Vec2): Vec2 | null {
    return null;
  }
  /** Puddles one could swim through (eels). */
  water(): readonly (Vec2 & { r: number })[] {
    return [];
  }
  /** Somewhere to hide close by (weasels). */
  hideout(_near: Vec2, _px: number): Vec2 | null {
    return null;
  }
  /** Hides it in what it stands at. False if there is no room after all. */
  takeIn(_e: Enemy): boolean {
    return false;
  }
  /** Sets off the `n` geysers around the kiwi in `ms`, and says where they are (bosses). */
  wakeVents(_n: number, _ms: number): Vec2[] {
    return [];
  }

  /** Explains the map's trick, once, the first time it matters. */
  protected tell(title: string, hint: string): void {
    if (this.told) return;
    this.told = true;
    this.host.announce(title, hint);
  }
}

/** Room for round pools between the trees and rocks, away from where the kiwi starts and from one another. */
export function pools({ rng, spawn, clear }: Ground, count: number, min: number, max: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 2500 && out.length < count; i++) {
    const p = { x: 130 + rng() * (WORLD.width - 260), y: 130 + rng() * (WORLD.height - 260), r: min + rng() * (max - min) * (i < 900 ? 1 : 0.4) };
    const apart = (q: Vec2, r: number) => Math.hypot(p.x - q.x, p.y - q.y) > p.r + r;
    if (clear(p.x, p.y, p.r - 50) && apart(spawn, 150) && out.every((q) => apart(q, q.r + 46))) out.push(p);
  }
  return out;
}
