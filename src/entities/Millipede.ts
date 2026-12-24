import Phaser from 'phaser';
import { ENEMIES, MILLIPEDE as M } from '../config/balance';
import { reflectAngle } from '../systems/coast';
import { Enemy, type Errand, type Target } from './Enemy';

type Pose = 'walk' | 'ball' | 'belly';
const POSE: Record<Pose, string> = { walk: 'millipede', ball: 'millipede-ball', belly: 'millipede-belly' };

/**
 * The Meadow Centipede: curls up, then rolls as an armoured wheel, bouncing off whatever it meets. When it runs out of
 * bounces (or a blast tips it over) it lies on its back for a while, all soft belly.
 */
export class Millipede extends Enemy {
  private mode: 'walk' | 'curl' | 'roll' | 'belly' = 'walk';
  private until = 0;
  private again = 0;
  private course = 0;
  private bounces = 0;
  private bouncedAt = 0;
  private hit = false;
  private step = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'millipede', ENEMIES.millipede);
  }

  get rolling(): boolean {
    return this.mode === 'roll';
  }

  get contactDamage(): number {
    if (this.mode === 'roll') return this.hit ? 0 : M.rollDamage;
    return this.mode === 'belly' ? 0 : this.stats.contactDamage;
  }

  onTouch(): void {
    if (this.mode !== 'roll') return;
    this.hit = true;
    this.host.shoveKiwi(this, M.rollShovePx);
  }

  takeHit(damage: number, now: number, fromAngle?: number): boolean {
    const mul = this.mode === 'roll' ? M.shellMul : this.mode === 'belly' ? M.bellyMul : 1;
    if (mul < 1) this.host.blocked(this.x, this.y);
    return super.takeHit(damage * mul, now, fromAngle);
  }

  /** A blast tips the wheel over. */
  crack(now: number): void {
    if (this.mode === 'roll' || this.mode === 'curl') this.tip(now);
  }

  protected onSpawn(now: number): void {
    this.walk(now);
    this.step = Math.random() * 5000;
  }

  protected onKnocked(now: number): void {
    if (this.mode === 'roll' || this.mode === 'curl') this.walk(now);
  }

  knock(angle: number, speed: number, stunMs: number, now: number, minTaken = 0): void {
    if (this.mode !== 'roll') super.knock(angle, speed, stunMs, now, minTaken); // a wheel in full spin takes some stopping
  }

  daze(ms: number, now: number): void {
    if (this.mode === 'roll') return this.tip(now);
    super.daze(ms, now);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.mode !== 'walk') this.walk(now);
    super.runErrand(errand, now);
  }

  protected think(target: Target, now: number): void {
    switch (this.mode) {
      case 'walk':
        if (now >= this.again && this.distanceTo(target) < M.rollRange) {
          this.mode = 'curl';
          this.until = now + M.curlMs * this.host.difficulty.warn;
          this.halt();
          this.course = this.angleTo(target);
          this.setRotation(this.course);
          this.setScale(0.88, 1.12);
          return this.showAlert(true);
        }
        return this.chaseToward(target, this.speed, now, Math.sin(((now + this.step) / M.waveMs) * Math.PI * 2) * M.wave);
      case 'curl':
        this.halt();
        if (this.until - now > 200) this.course = this.angleTo(target);
        else this.pose('ball');
        this.setRotation(this.course);
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'roll';
        this.until = now + M.rollMs;
        this.bounces = 0;
        this.hit = false;
        this.setScale(1);
        this.pose('ball');
        this.host.playAt('roll', this.x, this.y, 0.7);
        return;
      case 'roll':
        this.edges(now);
        if (now >= this.until || this.bounces > M.bounces) return this.tip(now);
        this.moveAt(this.course, M.rollSpeed);
        return;
      case 'belly':
        this.halt();
        if (now >= this.until) this.walk(now);
    }
  }

  onHitObstacle(now: number, obstacle?: Target): void {
    if (this.mode !== 'roll' || !obstacle) return super.onHitObstacle(now, obstacle);
    if (now - this.bouncedAt < 90) return;
    this.bounce(now, reflectAngle(this.course, Phaser.Math.Angle.Between(obstacle.x, obstacle.y, this.x, this.y)));
  }

  private edges(now: number): void {
    const r = this.stats.radius + 2;
    const w = this.scene.physics.world.bounds;
    const c = Math.cos(this.course);
    const s = Math.sin(this.course);
    if ((this.x <= w.x + r && c < 0) || (this.x >= w.right - r && c > 0)) this.bounce(now, Math.PI - this.course);
    else if ((this.y <= w.y + r && s < 0) || (this.y >= w.bottom - r && s > 0)) this.bounce(now, -this.course);
  }

  private bounce(now: number, course: number): void {
    this.course = course;
    this.bouncedAt = now;
    this.bounces++;
    this.hit = false; // comes back for more
    this.host.playAt('clack', this.x, this.y, 0.7);
  }

  /** On its back, legs in the air. */
  private tip(now: number): void {
    this.showAlert(false);
    this.halt();
    this.mode = 'belly';
    const ms = M.bellyMs * this.host.difficulty.rest;
    this.until = now + ms;
    this.setScale(1);
    this.pose('belly');
    super.daze(ms, now);
  }

  private walk(now: number): void {
    const [a, b] = M.againMs;
    this.mode = 'walk';
    this.again = now + a + Math.random() * (b - a);
    this.showAlert(false);
    this.setScale(1);
    this.pose('walk');
  }

  private pose(p: Pose): void {
    if (this.texture.key !== POSE[p]) this.setTexture(POSE[p]);
  }
}
