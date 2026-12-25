import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import type { Vec2 } from '../systems/movement';
import type { Enemy } from '../entities/Enemy';
import { idOf } from '../view/ids';
import type { PropView } from '../view/types';

interface Standing {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Arc;
  until: number;
  /** The circle of its blast: whoever is in it is drawn in, nobody else. */
  reach: number;
  speed: number;
}

/** How often a ring closes in on a lantern, to show which way things go. */
const RING_MS = 280;

/** Glow-worm lanterns standing about, each dragging whoever is in its circle to the middle until it bursts (MortarWeapon sees to that). */
export class Lanterns {
  private all: Standing[] = [];

  constructor(private scene: Phaser.Scene) {}

  add(at: Vec2, until: number, reach: number, speed: number): void {
    const img = this.scene.add.image(at.x, at.y - 10, 'lantern').setDepth(9);
    const glow = this.scene.add.image(at.x, at.y, 'soft-light').setDepth(22.7).setTint(0x9dffb0).setBlendMode('ADD').setAlpha(0.75);
    glow.setScale((reach * 2.4) / glow.width);
    const ring = this.scene.add.circle(at.x, at.y, reach).setStrokeStyle(3, 0x9dffb0, 0.9).setDepth(6);
    this.all.push({ img, glow, ring, until, reach, speed });
    sfx.play('lantern', at);
  }

  update(now: number, dtMs: number, enemies: readonly Enemy[]): void {
    this.all = this.all.filter((l) => {
      if (now < l.until) {
        const left = l.until - now;
        l.img.setScale(1 + 0.12 * Math.sin(now / 25)); // about to burst
        const k = (left % RING_MS) / RING_MS;
        l.ring.setScale(Math.max(0.05, k)).setAlpha(1 - k * 0.6);
        for (const e of enemies) {
          const [dx, dy] = [l.ring.x - e.x, l.ring.y - e.y];
          const d = Math.hypot(dx, dy);
          if (!e.active || e.untargetable || d > l.reach || d < 10) continue;
          // The heavier, the slower; what nothing can push isn't pulled either.
          const hold = e.stats.knockbackTaken ? Math.max(0.6, Math.min(1, e.stats.knockbackTaken * 1.4)) : 0;
          const step = Math.min(d - 10, (l.speed * hold * dtMs) / 1000);
          if (step > 0) e.drag((dx / d) * step, (dy / d) * step);
        }
        return true;
      }
      l.img.destroy();
      l.glow.destroy();
      l.ring.destroy();
      return false;
    });
  }

  /** The nearest one with `from` in its circle: whoever is caught goes for it, and forgets the kiwi. */
  lureFor(from: Vec2): Vec2 | null {
    let best: Vec2 | null = null;
    let bd = Infinity;
    for (const { ring, reach } of this.all) {
      const d = Math.hypot(ring.x - from.x, ring.y - from.y);
      if (d <= reach && d < bd) [best, bd] = [{ x: ring.x, y: ring.y }, d];
    }
    return best;
  }

  views(): PropView[] {
    return this.all.map(({ img, reach }) => ({ id: idOf(img), kind: 'lantern', x: img.x, y: img.y + 10, rotation: 0, lift: 0, held: false, visible: true, size: reach }));
  }
}
