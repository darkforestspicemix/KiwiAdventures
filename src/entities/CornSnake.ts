import type Phaser from 'phaser';
import { CORNSNAKE as C, ENEMIES } from '../config/balance';
import { t } from '../i18n';
import { Enemy, type Errand, type Target } from './Enemy';

/** The Corn Snake: winds its way in, shoots out, and wraps itself round the kiwi until a dodge throws it off. */
export class CornSnake extends Enemy {
  private mode: 'slither' | 'coil' | 'lunge' | 'hug' | 'tired' = 'slither';
  private until = 0;
  private again = 0;
  private course = 0;
  private goal = 0;
  private from: Target = { x: 0, y: 0 };
  private beat = 0;
  private squeezeAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'cornsnake', ENEMIES.cornsnake);
  }

  get native(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.mode === 'hug' ? 0 : this.mode === 'lunge' ? C.lungeDamage : this.stats.contactDamage;
  }

  onTouch(now: number): void {
    if (this.mode !== 'lunge') return;
    this.mode = 'hug';
    this.until = now + C.holdMs;
    this.squeezeAt = now + C.squeezeMs;
    this.setTexture('cornsnake-hug').setScale(1);
    this.passThrough(true);
    this.host.holdKiwi(C.holdMul, C.holdMs, t('Wrapped up! Dodge to break free'));
    this.host.playAt('snakeStrike', this.x, this.y);
  }

  protected onSpawn(now: number): void {
    this.again = now + 600;
    this.beat = Math.random() * 1000;
    this.uncoil();
  }

  protected onDeath(): void {
    this.uncoil();
  }

  protected onKnocked(now: number): void {
    if (this.mode !== 'slither') this.again = now + C.againMs * 0.6;
    this.uncoil();
    this.showAlert(false);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode !== 'slither') this.uncoil();
    this.chaseToward(errand.to, this.speed * errand.speedMul, now, this.wind(now));
  }

  protected think(target: Target, now: number): void {
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'slither':
        if (this.distanceTo(target) >= C.lungeRange || now < this.again) return this.chaseToward(target, this.speed, now, this.wind(now));
        this.mode = 'coil';
        this.until = now + C.coilMs * warn;
        this.setTexture('cornsnake-coiled');
        this.showAlert(true);
        return this.halt();
      case 'coil': {
        this.halt();
        const left = this.until - now;
        if (left > C.coilMs * 0.4) {
          this.course = this.angleTo(target);
          this.goal = Math.min(C.lungeMaxPx, this.distanceTo(target) + C.lungePastPx);
        }
        this.setRotation(this.course);
        if (left > 0) return;
        this.showAlert(false);
        this.setTexture('cornsnake').setScale(1.1, 0.9);
        this.mode = 'lunge';
        this.from = { x: this.x, y: this.y };
        this.until = now + 800;
        this.host.playAt('snakeStrike', this.x, this.y, 0.8);
        return;
      }
      case 'lunge':
        if (now < this.until && this.distanceTo(this.from) < this.goal) return this.moveAt(this.course, C.lungeSpeed);
        return this.lie(C.tiredMs * rest, now);
      case 'hug': {
        this.halt();
        if (this.host.kiwiDodging()) {
          this.lie(0, now);
          return this.daze(C.thrownMs, now);
        }
        // A hair in front of it, so the kiwi stays in the picture.
        this.setPosition(target.x, target.y + 6);
        this.setRotation(this.rotation + 0.02);
        if (now >= this.squeezeAt) {
          this.squeezeAt = now + C.squeezeMs;
          this.host.bossStomp(this.x, this.y, 10, C.squeezeDamage, true);
        }
        if (now >= this.until) this.lie(C.tiredMs * rest, now);
        return;
      }
      case 'tired':
        this.halt();
        if (now < this.until) return;
        this.again = now + C.againMs * rest;
        this.uncoil();
    }
  }

  onHitObstacle(now: number, o?: Target): void {
    if (this.mode !== 'lunge') return super.onHitObstacle(now, o);
    this.lie(0, now);
    this.daze(C.tiredMs, now);
  }

  private wind(now: number): number {
    return Math.sin(((now + this.beat) / C.slitherMs) * Math.PI) * C.slither;
  }

  private lie(ms: number, now: number): void {
    this.uncoil();
    this.halt();
    this.mode = 'tired';
    this.until = now + ms;
  }

  private uncoil(): void {
    this.mode = 'slither';
    this.setTexture('cornsnake').setScale(1);
    this.passThrough(false);
  }

  /** Round the kiwi it bumps into nothing. */
  private passThrough(on: boolean): void {
    (this.body as Phaser.Physics.Arcade.Body).checkCollision.none = on;
  }
}
