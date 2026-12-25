import Phaser from 'phaser';
import { ENEMIES, PHEASANT as P, WORLD, type PheasantAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import { ringWithGaps } from '../systems/fields';
import { steer } from '../systems/meadow';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Great Pheasant, boss of the Summer Fields:
 * - rush: head down after the kiwi. It turns badly, and whatever it runs into stops it for a good while
 * - fan: rings of tail feathers with gaps that move round
 * - pounce: flutters up and comes down on a red circle, two or three times. Then it is out of breath
 * - crow: calls the grasshoppers
 */
export class Pheasant extends Boss<PheasantAttack, typeof P> {
  private fast = false;
  private course = 0;
  private left = 0;
  private from: Target = { x: 0, y: 0 };
  private to: Target = { x: 0, y: 0 };
  private upAt = 0;
  private fallAt = 0;
  private rings = 0;
  private nextRing = 0;
  private turn = 0;
  private lastAt = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'pheasant', ENEMIES.pheasant, P, (ctx, last, rng) =>
      weightedPick({ rush: ctx.distance > 130 ? 2.8 : 1.2, fan: 2.4, pounce: 2.8, crow: ctx.canSummon ? 2 : 0 }, last, rng, 'rush'),
    );
  }

  get native(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.fast ? P.rushDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive('grasshopper') < P.maxHoppersForCrow;
  }

  protected tidy(): void {
    this.fast = false;
    this.setTexture('pheasant');
  }

  protected windUp(attack: PheasantAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'rush' || attack === 'pounce') this.setScale(0.9, 1.1);
    else this.setScale(1.12);
    if (attack === 'fan') this.setTexture('pheasant-fan');
    if (attack === 'crow') this.setTexture('pheasant-crow');
  }

  protected begin(attack: PheasantAttack, target: Target, now: number): void {
    this.lastAt = now;
    if (attack === 'rush') {
      this.fast = true;
      this.course = this.angleTo(target);
      this.setScale(1.1, 0.9);
    } else if (attack === 'fan') {
      this.setTexture('pheasant-fan');
      this.setScale(1.12);
      this.rings = this.enraged ? P.enrageFanRings : P.fanRings;
      this.nextRing = now;
      this.turn = Math.random() * Math.PI * 2;
    } else if (attack === 'pounce') {
      this.left = this.enraged ? P.enragePounces : P.pounces;
      this.flutter(target, now);
    } else this.host.bossSummon(this.x, this.y, this.enraged ? P.enrageCrowCount : P.crowCount, 'grasshopper');
  }

  protected act(attack: PheasantAttack, target: Target, now: number): void {
    const ms = Math.min(50, now - this.lastAt);
    this.lastAt = now;
    if (attack === 'pounce') return this.pounce(target, now);
    if (attack === 'rush') {
      this.course = steer(this.course, this, target, Phaser.Math.DegToRad(P.rushTurnDeg), ms);
      this.moveAt(this.course, P.rushSpeed * (this.enraged ? 1.12 : 1));
      const b = this.body as Phaser.Physics.Arcade.Body;
      if (b.blocked.left || b.blocked.right || b.blocked.up || b.blocked.down) this.crash(now);
      return;
    }
    this.halt();
    if (attack !== 'fan' || now < this.nextRing) return;
    if (!this.rings) return this.finish(now);
    this.rings--;
    this.nextRing = now + P.fanEveryMs;
    for (const a of ringWithGaps(P.fanFeathers, P.fanGaps, P.fanGapFeathers, this.turn)) this.host.fireEnemyShot(this.x, this.y, a, P.featherSpeed, P.featherRange, P.featherDamage, 'plume');
    this.turn += 0.55;
    this.host.playAt('whoosh', this.x, this.y);
  }

  onHitObstacle(now: number): void {
    if (this.fast) this.crash(now);
  }

  /** Ran into something: hat over its eyes. */
  private crash(now: number): void {
    this.host.playAt('thunk', this.x, this.y);
    this.scene.cameras.main.shake(160, 0.008);
    this.spent(P.crashMs, now);
  }

  /** Beak open, wings hanging: now! */
  private spent(ms: number, now: number): void {
    this.exposed(ms, P.windedDamageMul, now);
    this.setTexture('pheasant-spent');
  }

  private flutter(target: Target, now: number): void {
    const r = this.stats.radius + 6;
    const d = Math.min(P.pounceMaxPx, this.distanceTo(target));
    const a = this.angleTo(target);
    this.from = { x: this.x, y: this.y };
    this.to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
    this.upAt = now;
    this.fallAt = now + this.warnMs(P.flutterMs);
    this.untargetable = true;
    this.passThrough(true);
    this.setTexture('pheasant-fly').setScale(1.08).setRotation(a);
    this.warnCircle(this.to.x, this.to.y, P.pounceRadius, now, this.fallAt + P.fallMs);
    this.host.playAt('flap', this.x, this.y);
  }

  private pounce(target: Target, now: number): void {
    this.halt();
    if (now < this.fallAt) {
      const k = Math.min(1, (now - this.upAt) / (this.fallAt - this.upAt));
      const s = Phaser.Math.Easing.Sine.InOut(k);
      this.setPosition(this.from.x + (this.to.x - this.from.x) * s, this.from.y + (this.to.y - this.from.y) * s);
      this.lift = 4.6 * Math.min(1, k * 1.5);
      return;
    }
    const k = Math.min(1, (now - this.fallAt) / P.fallMs);
    this.setPosition(this.to.x, this.to.y);
    this.setScale(0.9, 1.1);
    this.lift = 4.6 * (1 - k * k);
    if (k < 1) return;
    this.clearCircle();
    this.untargetable = false;
    this.passThrough(false);
    this.left--;
    this.host.bossStomp(this.x, this.y, P.pounceRadius, P.pounceDamage);
    if (!this.active) return;
    if (this.left > 0) this.flutter(target, now);
    else this.spent(P.windedMs, now);
  }
}
