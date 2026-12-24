import type Phaser from 'phaser';
import { ANT as A, ENEMIES } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/**
 * An Ant: marches behind the one in front of it. Near the kiwi the column breaks up, and they come from all sides.
 * When one falls, those close by lose their temper.
 */
export class Ant extends Enemy {
  private ahead: Enemy | null = null;
  private flank = 0;
  private angryUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'ant', ENEMIES.ant);
  }

  /** Marches behind this one from now on, and will go round the kiwi's other side. */
  follow(ahead: Ant): void {
    this.ahead = ahead;
    this.flank = (ahead.flank > 0 ? -1 : 1) * (A.flank[0] + Math.random() * (A.flank[1] - A.flank[0]));
  }

  /** Marching behind someone just now? */
  get marching(): boolean {
    return !!this.ahead;
  }

  alarm(now: number): void {
    if (now >= this.angryUntil) this.setScale(1.08, 0.95); // jaws open
    this.angryUntil = now + A.alarmMs;
  }

  protected onSpawn(): void {
    this.ahead = null;
    this.flank = 0;
    this.angryUntil = 0;
  }

  protected onDeath(): void {
    this.host.alarm(this, A.alarmPx);
  }

  protected think(target: Target, now: number): void {
    const angry = now < this.angryUntil;
    if (!angry && this.angryUntil) {
      this.angryUntil = 0;
      this.setScale(1);
    }
    const speed = this.speed * (angry ? A.alarmMul : 1);
    const d = this.distanceTo(target);
    if (this.ahead && (!this.ahead.active || this.ahead.untargetable || angry || d < A.spreadPx)) this.ahead = null;
    if (this.ahead) {
      const gap = this.distanceTo(this.ahead);
      if (gap > A.gapPx * 6) this.ahead = null; // lost them
      else if (gap < A.gapPx * 0.8) return this.moveAt(this.angleTo(this.ahead), speed * 0.45);
      else return this.chaseToward(this.ahead, speed * (gap > A.gapPx ? A.catchUpMul : 1), now);
    }
    // Round the side first, then straight in.
    const round = d < A.spreadPx * 1.3 ? Math.max(0, Math.min(1, (d - 45) / 110)) : 0;
    this.chaseToward(target, speed, now, this.flank * round);
  }
}
