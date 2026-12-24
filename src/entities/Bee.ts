import type Phaser from 'phaser';
import { BEE as B, ENEMIES } from '../config/balance';
import { beatOf } from '../systems/meadow';
import { Enemy, type Errand, type Target } from './Enemy';

/**
 * A Bee: hangs back in a loose cloud. The whole swarm keeps the same time: all warn together, and all charge at the
 * same spot together. Whoever has stung sits on the ground for a while, harmless.
 */
export class Bee extends Enemy {
  private mode: 'swarm' | 'aim' | 'charge' | 'spent' = 'swarm';
  private until = 0;
  private beat = 0;
  private far = 200;
  private tune = 0;
  private course = 0;
  private left = 0;
  private last: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'bee-big', ENEMIES.bee);
  }

  /** On the ground it is one of the crowd again. */
  get flies(): boolean {
    return this.mode !== 'spent';
  }

  get contactDamage(): number {
    return this.mode === 'charge' ? B.stingDamage : 0;
  }

  onTouch(now: number): void {
    this.host.playAt('sting', this.x, this.y);
    this.mode = 'spent';
    this.until = now + B.spentMs;
    this.daze(B.spentMs, now);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    return super.takeHit(damage * (this.mode === 'spent' ? B.spentMul : 1), now, fromAngle);
  }

  protected onSpawn(now: number): void {
    this.mode = 'swarm';
    this.tune = Math.random() * 5000;
    this.far = B.hoverPx[0] + Math.random() * (B.hoverPx[1] - B.hoverPx[0]);
    this.beat = beatOf(now, B.beatMs);
  }

  protected onKnocked(): void {
    this.showAlert(false);
    this.halt();
    this.setScale(1);
    if (this.mode !== 'spent') this.mode = 'swarm';
  }

  /** Dazed bees sit in the grass, too. */
  tick(target: Target, now: number): void {
    if (this.status === 'dizzy') this.sink(0);
    super.tick(target, now);
  }

  protected runErrand(errand: Errand, now: number): void {
    this.hover(now);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    switch (this.mode) {
      case 'spent':
        if (now < this.until) return this.halt();
        this.mode = 'swarm';
        this.beat = beatOf(now, B.beatMs);
        return;
      case 'swarm': {
        this.hover(now);
        const beat = beatOf(now, B.beatMs);
        if (beat !== this.beat) {
          this.beat = beat;
          if (d < B.joinPx) {
            this.mode = 'aim';
            this.until = now + B.aimMs * this.host.difficulty.warn;
            this.halt();
            this.setScale(0.88, 1.12);
            return this.showAlert(true);
          }
        }
        // Keeps its distance, swaying: in when far off, out when too close, and never quite still.
        const off = Math.max(-1, Math.min(1, (d - this.far) / 80));
        const sway = Math.sin((now + this.tune) / 420);
        const a = this.angleTo(target);
        const x = Math.cos(a) * off - Math.sin(a) * sway * 0.55;
        const y = Math.sin(a) * off + Math.cos(a) * sway * 0.55;
        this.moveAt(Math.atan2(y, x), this.speed * Math.min(1, Math.hypot(x, y)));
        if (d < this.far * 1.6) this.setRotation(a);
        return;
      }
      case 'aim':
        this.hover(now);
        this.halt();
        if (this.until - now > 140) {
          this.course = this.angleTo(target);
          this.left = d + B.chargePastPx;
          this.setRotation(this.course);
        }
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'charge';
        this.last = { x: this.x, y: this.y };
        this.setScale(1.1, 0.9);
        this.host.playAt('buzz', this.x, this.y);
        return;
      case 'charge':
        this.left -= this.distanceTo(this.last);
        this.last = { x: this.x, y: this.y };
        this.lift = Math.max(0.35, this.lift - 0.09);
        if (this.left > 0) return this.moveAt(this.course, B.chargeSpeed);
        this.mode = 'swarm';
        this.setScale(1);
    }
  }

  onHitObstacle(now: number): void {
    if (this.mode === 'spent') super.onHitObstacle(now);
  }

  private hover(now: number): void {
    this.sink(1.05 + 0.2 * Math.sin((now + this.tune) / 260));
  }

  private sink(to: number): void {
    this.lift += (to - this.lift) * 0.1;
  }
}
