import type Phaser from 'phaser';
import { ENEMIES, LADYBIRD as L } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Toxic Ladybird: a walking helmet, until it opens up to fly. What it drops on the way burns. */
export class Ladybird extends Enemy {
  private mode: 'walk' | 'open' | 'fly' | 'rest' = 'walk';
  private until = 0;
  private again = 0;
  private course = 0;
  private goal = 0;
  private flown = 0;
  private dropped = 0;
  private last: Target = { x: 0, y: 0 };
  private clinkAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'ladybird', ENEMIES.ladybird);
  }

  get native(): boolean {
    return true;
  }

  get flies(): boolean {
    return this.mode === 'fly';
  }

  /** Above the kiwi's head it touches nobody. */
  get contactDamage(): number {
    return this.mode === 'fly' ? 0 : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.again = now + 900 + Math.random() * 900;
    this.shut();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode === 'rest') return;
    if (this.mode !== 'walk') this.again = now + L.againMs * 0.5;
    this.shut();
  }

  /** A blast flings its wings open. */
  crack(now: number): void {
    if (!this.active || this.leaving) return;
    this.showAlert(false);
    this.lay(now);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    if (this.mode !== 'walk') return super.takeHit(damage * L.bareMul, now, fromAngle);
    if (now >= this.clinkAt) {
      this.clinkAt = now + 260;
      this.host.blocked(this.x, this.y);
    }
    return super.takeHit(damage * L.shell, now, fromAngle);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode !== 'walk') this.shut();
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'walk':
        if (this.distanceTo(target) >= L.flyRange || now < this.again) return this.chaseToward(target, this.speed, now, Math.sin(now / 420) * 0.3);
        this.mode = 'open';
        this.until = now + L.openMs * this.host.difficulty.warn;
        this.setTexture('ladybird-open').setScale(0.95, 1.05);
        this.showAlert(true);
        return this.halt();
      case 'open':
        this.halt();
        this.course = this.angleTo(target);
        this.setRotation(this.course);
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'fly';
        this.setScale(1);
        this.goal = Math.min(L.flyMaxPx, this.distanceTo(target) + L.flyPastPx);
        this.flown = this.dropped = 0;
        this.last = { x: this.x, y: this.y };
        this.host.playAt('buzz', this.x, this.y, 0.8);
        return;
      case 'fly': {
        this.flown += this.distanceTo(this.last);
        this.last = { x: this.x, y: this.y };
        const k = Math.min(1, this.flown / this.goal);
        this.lift = 2.3 * Math.min(1, k * 5, (1 - k) * 5 + 0.05);
        while (this.dropped < Math.floor(this.flown / L.dropEveryPx)) {
          this.dropped++;
          this.host.toxicPool(this.x, this.y, L.poolPx, L.poolMs, L.poolDamage, L.poolEveryMs);
        }
        if (k < 1) return this.moveAt(this.course, L.flySpeed);
        return this.lay(now);
      }
      case 'rest':
        this.halt();
        if (now < this.until) return;
        this.again = now + L.againMs * this.host.difficulty.rest * (0.8 + Math.random() * 0.4);
        this.shut();
    }
  }

  onHitObstacle(now: number, o?: { x: number; y: number }): void {
    if (this.mode === 'fly') return this.lay(now); // flew into a sheaf
    super.onHitObstacle(now, o);
  }

  /** Down, out of breath, wings still open. */
  private lay(now: number): void {
    this.halt();
    this.lift = 0;
    this.mode = 'rest';
    this.until = now + L.restMs * this.host.difficulty.rest;
    this.setTexture('ladybird-open').setScale(1);
  }

  private shut(): void {
    this.mode = 'walk';
    this.lift = 0;
    this.setTexture('ladybird').setScale(1);
  }
}
