import type Phaser from 'phaser';
import { ENEMIES, TAHR as T } from '../config/balance';
import { Enemy, type Target } from './Enemy';

/**
 * The Tahr has two attacks, and takes turns. It turns its back and kicks a ball of snow with its hind legs, which grows all
 * the way. And it lowers its horns and charges: straight on, past the kiwi, or into a tree, which leaves it dazed.
 */
export class Tahr extends Enemy {
  private mode: 'walk' | 'turn' | 'aim' | 'charge' | 'rest' = 'walk';
  private until = 0;
  private again = 0;
  private from: Target = { x: 0, y: 0 };
  private far = 0;
  private charges = false; // next time
  private hitDone = false;
  private side = 1;
  private kickedUntil = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'tahr', ENEMIES.tahr);
  }

  get contactDamage(): number {
    return this.mode === 'charge' ? (this.hitDone ? 0 : T.chargeDamage) : super.contactDamage;
  }

  protected onSpawn(now: number): void {
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.charges = Math.random() < 0.5;
    this.again = now + 900 + Math.random() * 700;
    this.walk();
  }

  protected onKnocked(now: number): void {
    this.showAlert(false);
    if (this.mode !== 'walk') this.again = now + T.againMs * 0.5;
    this.walk();
  }

  onTouch(): void {
    if (this.mode !== 'charge' || this.hitDone) return;
    this.hitDone = true;
    this.host.shoveKiwi(this, T.chargeShove);
  }

  onHitObstacle(now: number, obstacle?: Target): void {
    if (this.mode !== 'charge') return super.onHitObstacle(now, obstacle);
    this.halt();
    this.daze(T.treeDazeMs, now); // that ends the charge, too
    this.scene.cameras.main.shake(80, 0.003);
  }

  protected think(target: Target, now: number): void {
    const d = this.distanceTo(target);
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'walk':
        if (now >= this.again && d < T.ballRange) {
          // Too close for a ball to be worth it: horns, whoever's turn it is.
          return this.charges || d < T.ballMinPx ? this.wind('aim', T.aimMs * warn, now) : this.wind('turn', T.turnMs * warn, now);
        }
        // Not too close while it waits: it likes a run-up.
        return this.chaseToward(target, this.speed, now, d < 230 ? this.side * 1.4 : 0);
      case 'turn':
      case 'aim':
        this.halt();
        if (this.until - now > 190) this.setRotation(this.angleTo(target) + (this.mode === 'turn' ? Math.PI : 0));
        if (now < this.until) return;
        this.showAlert(false);
        if (this.mode === 'turn') {
          const back = this.rotation + Math.PI;
          this.host.rollBall({ x: this.x + Math.cos(back) * 34, y: this.y + Math.sin(back) * 34 }, back);
          this.setTexture('tahr-kicking').setScale(1);
          this.charges = true;
          this.kickedUntil = now + T.kickMs;
          return this.rest(now, T.restMs * rest);
        }
        this.mode = 'charge';
        this.charges = false;
        this.hitDone = false;
        this.from = { x: this.x, y: this.y };
        this.far = Math.min(T.chargeMaxPx, d + T.chargePastPx);
        this.until = now + (this.far / T.chargeSpeed) * 1000 + 150; // or the edge of the map is in the way
        this.host.playAt('snowBurst', this.x, this.y, 0.6);
        this.setScale(1.1, 0.9);
        return;
      case 'charge':
        if (this.distanceTo(this.from) < this.far && now < this.until) return this.moveAt(this.rotation, T.chargeSpeed);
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

  private wind(mode: 'turn' | 'aim', ms: number, now: number): void {
    this.mode = mode;
    this.until = now + ms;
    if (mode === 'turn') this.setScale(1);
    else this.setScale(0.88, 1.12);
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
