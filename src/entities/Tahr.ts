import type Phaser from 'phaser';
import { ENEMIES, TAHR as T } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/** The Tahr: turns its back and kicks a ball of snow at the kiwi with its hind legs, and it grows all the way. From close by, it butts the kiwi. */
export class Tahr extends Enemy {
  private mode: 'walk' | 'turn' | 'rear' | 'butt' | 'rest' = 'walk';
  private until = 0;
  private again = 0;
  private from: Target = { x: 0, y: 0 };
  private hitDone = false;
  private side = 1;
  private kickedUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'tahr', ENEMIES.tahr);
  }

  get contactDamage(): number {
    return this.mode === 'butt' ? (this.hitDone ? 0 : T.buttDamage) : super.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.again = now + 900 + Math.random() * 700;
    this.walk();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode !== 'walk') this.again = now + T.againMs * 0.5;
    this.walk();
  }

  onTouch(): void {
    if (this.mode !== 'butt' || this.hitDone) return;
    this.hitDone = true;
    this.host.shoveKiwi(this, T.buttShove);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'walk':
        if (now >= this.again) {
          if (d < T.hornRange) return this.wind('rear', T.rearMs * warn, now);
          if (d < T.ballRange && d > T.ballMinPx) return this.wind('turn', T.turnMs * warn, now);
        }
        // Not too close while it waits: it likes a run-up.
        return this.chaseToward(target, this.speed, now, d < 230 ? this.side * 1.4 : 0);
      case 'turn':
      case 'rear':
        this.halt();
        if (this.until - now > 190) this.setRotation(this.angleTo(target) + (this.mode === 'turn' ? Math.PI : 0));
        if (now < this.until) return;
        this.showAlert(false);
        if (this.mode === 'turn') {
          const back = this.rotation + Math.PI;
          this.host.rollBall({ x: this.x + Math.cos(back) * 34, y: this.y + Math.sin(back) * 34 }, back);
          this.setTexture('tahr-kicking').setScale(1);
          this.kickedUntil = now + T.kickMs;
          return this.rest(now, T.restMs * rest);
        }
        this.mode = 'butt';
        this.hitDone = false;
        this.from = { x: this.x, y: this.y };
        this.until = now + 600;
        this.setScale(1.1, 0.9);
        return;
      case 'butt':
        if (this.distanceTo(this.from) < T.buttPx && now < this.until) return this.moveAt(this.rotation, T.buttSpeed);
        this.setScale(1);
        return this.rest(now, T.restMs * 1.2 * rest);
      case 'rest':
        this.halt();
        if (now >= this.kickedUntil) this.setTexture('tahr'); // hind feet back on the ground
        if (this.until - now < T.restMs * 0.7) this.setScale(1);
        if (now < this.until) return;
        this.side *= -1;
        this.again = now + T.againMs * rest;
        this.walk();
    }
  }

  private wind(mode: 'turn' | 'rear', ms: number, now: number): void {
    this.mode = mode;
    this.until = now + ms;
    this.setScale(mode === 'turn' ? 1 : 1.14);
    this.halt();
    this.showAlert(true);
  }

  private rest(now: number, ms: number): void {
    this.mode = 'rest';
    this.until = now + ms;
    this.halt();
  }

  private walk(): void {
    this.mode = 'walk';
    this.setTexture('tahr').setScale(1);
  }
}
