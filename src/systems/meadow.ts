import type { Vec2 } from './movement';

/** Maths for the Spring Meadow. Phaser-free, so it can be tested. */

/** Which beat of the swarm's tune this is: the same for every bee, so they all move at once. */
export const beatOf = (now: number, beatMs: number): number => Math.floor(now / beatMs);

/** A seed on the wind: the heading after `ms`, turning at most `rate` (radians per second) toward `to`. */
export function steer(heading: number, from: Vec2, to: Vec2, rate: number, ms: number): number {
  const want = Math.atan2(to.y - from.y, to.x - from.x) - heading;
  const diff = Math.atan2(Math.sin(want), Math.cos(want));
  const most = (rate * ms) / 1000;
  return heading + Math.max(-most, Math.min(most, diff));
}

/** How full a nectar bell is, 0 to 1, when it was last drunk from at `at` (null: never). */
export const nectarAt = (now: number, at: number | null, refillMs: number): number => (at === null ? 1 : Math.min(1, Math.max(0, (now - at) / refillMs)));
