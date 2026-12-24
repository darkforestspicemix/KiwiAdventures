import Phaser from 'phaser';
import { ENEMIES, HORNET as H, WORLD, type HornetAttack } from '../config/balance';
import { weightedPick } from '../systems/boss';
import { fanAngles } from '../systems/hazards';
import { Boss } from './Boss';
import type { Target } from './Enemy';

/**
 * The Great Hornet, boss of the Spring Meadow:
 * - dive: up, then straight down onto a red circle, two or three times. After the last its sting is stuck in the ground.
 * - volley: fans of stings; the gaps move from one to the next
 * - flyby: low and fast right across, dropping stings to both sides
 * - swarm: calls its little cousins, the bees
 */
export class Hornet extends Boss<HornetAttack, typeof H> {
  private divesLeft = 0;
  private from: Target = { x: 0, y: 0 };
  private to: Target = { x: 0, y: 0 };
  private upAt = 0;
  private low = 0;
  private fallAt = 0;
  private fast = false;
  private course = 0;
  private goal = 0;
  private flown = 0;
  private dropped = 0;
  private volley = 0;
  private nextVolley = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'hornet', ENEMIES.hornet, H, (ctx, last, rng) =>
      weightedPick({ dive: 3, volley: ctx.distance > 140 ? 2.4 : 1, flyby: ctx.distance > 160 ? 2.4 : 1.2, swarm: ctx.canSummon ? 2 : 0 }, last, rng, 'dive'),
    );
  }

  get flies(): boolean {
    return true;
  }

  get contactDamage(): number {
    return this.fast ? H.flybyDamage : this.stats.contactDamage;
  }

  protected maySummon(): boolean {
    return this.host.ratsAlive('bee') < H.maxBeesForSwarm;
  }

  protected tidy(): void {
    this.fast = false;
  }

  onHitObstacle(): void {} // over it

  /** Between attacks it hangs in the air; dazed, or with its sting in the ground, it sits. */
  tick(target: Target, now: number): void {
    const before = this.lift;
    super.tick(target, now);
    if (!this.active || (this.phase === 'act' && this.brain.attack === 'dive')) return;
    const to = this.status === 'dizzy' ? 0 : this.fast ? 0.45 : H.hover + 0.16 * Math.sin(now / 230);
    this.lift = before + (to - before) * (to ? 0.12 : 0.4);
  }

  protected windUp(attack: HornetAttack, target: Target): void {
    this.setRotation(this.angleTo(target));
    if (attack === 'swarm' || attack === 'volley') this.setScale(1.12);
    else this.setScale(0.9, 1.1);
    if (attack !== 'flyby') return;
    this.course = this.angleTo(target);
    this.goal = Math.min(H.flybyMaxPx, this.distanceTo(target) + H.flybyPastPx);
  }

  protected begin(attack: HornetAttack, target: Target, now: number): void {
    if (attack === 'dive') {
      this.divesLeft = this.enraged ? H.enrageDives : H.dives;
      this.climb(target, now);
    } else if (attack === 'volley') {
      this.volley = 0;
      this.nextVolley = now;
      this.setScale(1.12);
    } else if (attack === 'flyby') {
      this.fast = true;
      this.from = { x: this.x, y: this.y };
      this.flown = this.dropped = 0;
      this.setScale(1.1, 0.9);
      this.host.playAt('buzz', this.x, this.y, 1.4);
    } else this.host.bossSummon(this.x, this.y, this.enraged ? H.enrageSwarmCount : H.swarmCount, 'bee');
  }

  protected act(attack: HornetAttack, target: Target, now: number): void {
    if (attack === 'dive') return this.dive(target, now);
    if (attack === 'flyby') return this.flyby(now);
    this.halt();
    if (attack !== 'volley') return;
    this.setRotation(this.angleTo(target));
    if (now < this.nextVolley) return;
    this.nextVolley = now + H.volleyEveryMs;
    for (const a of fanAngles(this.angleTo(target), H.volleyStings, Phaser.Math.DegToRad(H.volleyArcDeg), this.volley++)) this.sting(a, H.stingSpeed, H.stingRange);
  }

  private sting(angle: number, speed: number, range: number): void {
    this.host.fireEnemyShot(this.x, this.y, angle, speed, range, H.stingDamage, 'stinger');
  }

  private climb(target: Target, now: number): void {
    const r = this.stats.radius + 6;
    const d = Math.min(H.diveMaxPx, this.distanceTo(target));
    const a = this.angleTo(target);
    this.from = { x: this.x, y: this.y };
    this.to = { x: Phaser.Math.Clamp(this.x + Math.cos(a) * d, r, WORLD.width - r), y: Phaser.Math.Clamp(this.y + Math.sin(a) * d, r, WORLD.height - r) };
    this.upAt = now;
    this.low = this.lift;
    this.fallAt = now + this.warnMs(H.climbMs);
    this.untargetable = true;
    this.passThrough(true);
    this.setRotation(a);
    this.setScale(1.08);
    this.warnCircle(this.to.x, this.to.y, H.diveRadius, now, this.fallAt + H.fallMs);
    this.host.playAt('buzz', this.x, this.y, 1.2);
  }

  private dive(target: Target, now: number): void {
    this.halt();
    if (now < this.fallAt) {
      const t = Math.min(1, (now - this.upAt) / (this.fallAt - this.upAt));
      const k = Phaser.Math.Easing.Sine.InOut(t);
      this.setPosition(this.from.x + (this.to.x - this.from.x) * k, this.from.y + (this.to.y - this.from.y) * k);
      this.lift = this.low + (5.2 - this.low) * Math.min(1, t * 1.6);
      return;
    }
    const t = Math.min(1, (now - this.fallAt) / H.fallMs);
    this.setPosition(this.to.x, this.to.y);
    this.setScale(0.9, 1.1); // sting first
    this.lift = 5.2 * (1 - t * t);
    if (t < 1) return;
    this.clearCircle();
    this.untargetable = false;
    this.passThrough(false);
    this.divesLeft--;
    this.host.bossStomp(this.x, this.y, H.diveRadius, H.diveDamage);
    if (!this.active) return;
    if (this.divesLeft > 0) this.climb(target, now);
    else {
      this.host.playAt('thunk', this.x, this.y);
      this.exposed(H.stuckMs, H.stuckDamageMul, now);
    }
  }

  private flyby(now: number): void {
    this.moveAt(this.course, H.flybySpeed * (this.enraged ? 1.12 : 1));
    this.flown = Math.hypot(this.x - this.from.x, this.y - this.from.y);
    while (this.dropped * H.dropEveryPx < this.flown) {
      this.dropped++;
      for (const s of [-1, 1]) this.sting(this.course + (s * Math.PI) / 2, H.dropSpeed, H.dropRange);
    }
    const b = this.body as Phaser.Physics.Arcade.Body;
    if (this.flown >= this.goal || b.blocked.left || b.blocked.right || b.blocked.up || b.blocked.down) this.finish(now);
  }
}
