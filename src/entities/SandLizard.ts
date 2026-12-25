import type Phaser from 'phaser';
import { ENEMIES, SANDLIZARD as S } from '../config/balance';
import { Enemy, type Errand, type Target } from './Enemy';

const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

/** The Sand Lizard: a dash, a dead stop, a dash, a bite. Its tail is the price it pays to get away once. */
export class SandLizard extends Enemy {
  private mode: 'dash' | 'freeze' | 'aim' | 'bite' | 'tired' | 'flee' = 'dash';
  private until = 0;
  private again = 0;
  private side = 1;
  private course = 0;
  private goal = 0;
  private from: Target = { x: 0, y: 0 };
  private tail = true;

  constructor(scene: Phaser.Scene) {
    super(scene, 'sandlizard', ENEMIES.sandlizard);
  }

  get native(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.mode === 'flee' ? 0 : this.mode === 'bite' ? S.biteDamage : this.stats.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.tail = true;
    this.setTexture('sandlizard');
    this.again = now + 500;
    this.dash(now);
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    this.setScale(1);
    if (this.mode === 'flee') return;
    if (this.mode === 'aim') this.again = now + S.againMs * 0.5;
    this.dash(now);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const died = super.takeHit(damage, now, fromAngle);
    if (!died && this.tail && !this.leaving && this.health.fraction < S.shedAt) this.shed(now);
    return died;
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode !== 'dash') this.dash(now);
    this.chaseToward(errand.to, this.speed * errand.speedMul, now);
  }

  protected think(target: Target, now: number): void {
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'dash':
        if (now >= this.until) {
          this.mode = 'freeze';
          this.until = now + between(S.freezeMs);
          return this.halt();
        }
        return this.chaseToward(target, this.speed, now, this.side * 0.45 * Math.cos(now / 170));
      case 'freeze':
        this.halt();
        this.setRotation(this.angleTo(target));
        if (this.distanceTo(target) < S.biteRange && now >= this.again) {
          this.mode = 'aim';
          this.until = now + S.biteWarnMs * warn;
          this.setScale(0.9, 1.1);
          return this.showAlert(true);
        }
        if (now >= this.until) this.dash(now);
        return;
      case 'aim':
        this.halt();
        if (this.until - now > 150) {
          this.course = this.angleTo(target);
          this.goal = this.distanceTo(target) + S.bitePastPx;
        }
        this.setRotation(this.course);
        if (now < this.until) return;
        this.showAlert(false);
        this.setScale(1.1, 0.9);
        this.mode = 'bite';
        this.from = { x: this.x, y: this.y };
        this.until = now + 700;
        this.host.playAt('snap', this.x, this.y, 0.7);
        return;
      case 'bite':
        if (now < this.until && this.distanceTo(this.from) < this.goal) return this.moveAt(this.course, S.biteSpeed);
        this.halt();
        this.setScale(1);
        this.mode = 'tired';
        this.until = now + S.tiredMs * rest;
        return;
      case 'tired':
        this.halt();
        if (now < this.until) return;
        this.again = now + S.againMs * rest;
        this.dash(now);
        return;
      case 'flee':
        if (now < this.until) return this.moveAt(this.angleTo(target) + Math.PI + 0.5 * Math.sin(now / 90), this.speed * S.fleeMul);
        this.again = now + 300;
        this.dash(now);
    }
  }

  /** Something to look at, while the rest of it makes off. */
  private shed(now: number): void {
    this.tail = false;
    this.showAlert(false);
    this.setScale(1);
    this.setTexture('sandlizard-stub');
    this.host.dropTail(this.x - Math.cos(this.rotation) * 20, this.y - Math.sin(this.rotation) * 20, this.rotation, S.tailMs, this.size);
    this.host.playAt('snap', this.x, this.y);
    this.speed *= S.bareMul;
    this.mode = 'flee';
    this.until = now + S.fleeMs;
  }

  private dash(now: number): void {
    this.mode = 'dash';
    this.side *= -1;
    this.until = now + between(S.dashMs);
  }
}
