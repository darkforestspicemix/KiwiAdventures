import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { TAHR, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import type { Vec2 } from '../systems/movement';
import { idOf } from '../view/ids';
import type { PropView } from '../view/types';

interface Ball extends Vec2 {
  img: Phaser.GameObjects.Image;
  angle: number;
  went: number;
  r: number;
  /** The kiwi can shoot it apart. */
  health: number;
  hits: Set<object>;
}

export interface RollersHost {
  readonly kiwi: Vec2;
  hurtEnemy(e: Enemy, damage: number): void;
  /** False while nothing can hurt the kiwi. */
  hitKiwi(damage: number, from: Vec2, push: number): boolean;
  /** A tree, a rock or a snowdrift right here? */
  blocked(x: number, y: number, r: number): boolean;
  puff(at: Vec2, r: number): void;
}

/** How hard it pushes a predator aside. */
const PUSH = 340;

/** The tahrs' snowballs: they roll along the ground, grow, and flatten whoever is in the way. */
export class Rollers {
  private balls: Ball[] = [];

  constructor(
    private scene: Phaser.Scene,
    private host: RollersHost,
  ) {}

  /** A tahr sets one off. */
  butt({ x, y }: Vec2, angle: number): void {
    const img = this.scene.add.image(x, y, 'bigsnowball').setDepth(9).setScale(TAHR.ballFrom / 32).setTint(0xc8dcf4);
    this.balls.push({ x, y, img, angle, went: 0, r: TAHR.ballFrom, health: TAHR.ballHealth, hits: new Set() });
    sfx.play('rollSnow', { x, y });
  }

  update(dtMs: number, enemies: readonly Enemy[], now: number): void {
    for (const b of this.balls) {
      const step = (TAHR.ballSpeed * dtMs) / 1000;
      b.x += Math.cos(b.angle) * step;
      b.y += Math.sin(b.angle) * step;
      b.went += step;
      b.r = TAHR.ballFrom + (TAHR.ballTo - TAHR.ballFrom) * Math.min(1, b.went / TAHR.ballGrowPx);
      b.img.setPosition(b.x, b.y).setScale(b.r / 32).setRotation(b.angle + Math.sin(b.went / 26) * 0.25);
      for (const e of enemies) {
        if (!e.active || e.untargetable || e.lift > 0.9 || b.hits.has(e) || Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.stats.radius) continue;
        if (b.went < 60) {
          b.hits.add(e); // whoever sent it
          continue;
        }
        b.hits.add(e);
        this.host.hurtEnemy(e, TAHR.ballEnemyDamage);
        if (!e.active) continue;
        // Out of the way to the side it stood on, and along.
        const side = Math.sin(Math.atan2(e.y - b.y, e.x - b.x) - b.angle) >= 0 ? 1 : -1;
        e.knock(b.angle + side * 0.6, PUSH, 260, now);
        if (e.stats.knockbackTaken > 0) e.daze(TAHR.ballEnemyDazeMs, now);
      }
      const { kiwi } = this.host;
      if (!b.hits.has(kiwi) && Math.hypot(kiwi.x - b.x, kiwi.y - b.y) < b.r + 14 && this.host.hitKiwi(TAHR.ballDamage, b, TAHR.ballShove)) {
        b.hits.add(kiwi);
        b.health = 0;
      }
      const off = b.x < b.r || b.y < b.r || b.x > WORLD.width - b.r || b.y > WORLD.height - b.r;
      if (b.went >= TAHR.ballFar || off || b.health <= 0 || (b.went > 24 && this.host.blocked(b.x, b.y, b.r * 0.55))) this.end(b);
    }
    this.balls = this.balls.filter((b) => b.img.active);
  }

  /** The kiwi's shots wear a tahr's ball down. True if one was hit. */
  shoot(at: Vec2, damage: number, reach = 0): boolean {
    const b = this.balls.find((q) => q.img.active && Math.hypot(q.x - at.x, q.y - at.y) < q.r + 6 + reach);
    if (!b) return false;
    b.health -= damage;
    return true;
  }

  private end(b: Ball): void {
    b.img.destroy();
    this.host.puff(b, b.r);
  }

  /** The wave is over: they fall to bits. */
  clear(): void {
    for (const b of this.balls) b.health = 0;
  }

  views(): PropView[] {
    return this.balls.map((b): PropView => ({ id: idOf(b.img), kind: 'snowball', x: b.x, y: b.y, rotation: b.angle, lift: 0, held: false, visible: true, size: b.r, spin: b.went }));
  }
}
