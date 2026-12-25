import type Phaser from 'phaser';
import { ENEMIES, GRASSHOPPER as G } from '../config/balance';
import type { Errand, Target } from './Enemy';
import { Leaper } from './Leaper';

/** The Grasshopper: rubs its legs, leaps over everything, and comes down feet first where the kiwi stood. */
export class Grasshopper extends Leaper {
  private mode: 'hop' | 'tense' | 'leap' | 'rest' = 'hop';
  private until = 0;
  private again = 0;
  private goal: Target = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 'grasshopper', ENEMIES.grasshopper);
  }

  get native(): boolean {
    return true;
  }

  protected onSpawn(now: number): void {
    this.mode = 'hop';
    this.again = now + this.pause() * 0.7;
    this.resetLeap(now);
  }

  protected onDeath(): void {
    this.clearCircle();
  }

  protected onKnocked(now: number): void {
    this.land();
    this.resetLeap(now);
    this.clearCircle();
    this.showAlert(false);
    if (this.mode !== 'hop') this.again = now + 900;
    this.mode = 'hop';
    this.setScale(1);
  }

  protected runErrand(errand: Errand, now: number): void {
    if (this.leaping) return void this.flyOn(now);
    this.hopOn(errand.to, now, G.hopMs, this.speed * errand.speedMul * 1.5, [60, 120], 0.7);
  }

  protected think(target: Target, now: number): void {
    const { warn, rest } = this.host.difficulty;
    switch (this.mode) {
      case 'hop': {
        const sits = this.hopOn(target, now, G.hopMs, (G.hopPx * 1000 * (this.speed / this.stats.speed)) / G.hopMs, G.sitMs, 0.7, 0.7);
        const d = this.distanceTo(target);
        if (!sits || now < this.again || d > G.leapRange || d < 50) return;
        this.goal = this.host.clearAt(target.x, target.y) ? { x: target.x, y: target.y } : { x: this.x + (target.x - this.x) * 0.7, y: this.y + (target.y - this.y) * 0.7 };
        if (!this.host.clearAt(this.goal.x, this.goal.y)) return void (this.again = now + 400);
        this.mode = 'tense';
        this.until = now + G.leapWaitMs * warn;
        this.setRotation(this.angleTo(this.goal));
        this.setScale(0.88, 1.1);
        this.showAlert(true);
        this.warnCircle(this.goal.x, this.goal.y, G.landRadius, now, this.until + G.leapMs);
        return;
      }
      case 'tense':
        this.halt();
        if (now < this.until) return;
        this.showAlert(false);
        this.mode = 'leap';
        this.leapTo(this.goal, G.leapMs, G.leapHigh, now);
        this.host.playAt('chirp', this.x, this.y);
        return;
      case 'leap':
        if (!this.flyOn(now)) return;
        this.clearCircle();
        this.mode = 'rest';
        this.until = now + G.restMs * rest;
        this.setScale(0.9, 1.08);
        this.host.bossStomp(this.x, this.y, G.landRadius, G.landDamage, true);
        return;
      case 'rest':
        this.halt();
        if (now < this.until) return;
        this.setScale(1);
        this.mode = 'hop';
        this.again = now + this.pause();
    }
  }

  private pause(): number {
    const [a, b] = G.againMs;
    return (a + Math.random() * (b - a)) * this.host.difficulty.rest;
  }
}
