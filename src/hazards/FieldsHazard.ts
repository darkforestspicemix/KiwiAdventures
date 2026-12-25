import type Phaser from 'phaser';
import { FIELDS as F, KIWI, WEAPONS, WORLD } from '../config/balance';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { grownAt, rolled, sow } from '../systems/fields';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, pools, type Ground, type HazardHost } from './Hazard';

interface Tuft extends Vec2 {
  kind: 'wheat' | 'barley';
  /** When it was mown. null: it stands. */
  at: number | null;
  img: Phaser.GameObjects.Image;
}

interface Bale extends Vec2 {
  home: Vec2;
  state: 'rest' | 'roll' | 'gone';
  since: number;
  from: Vec2;
  dir: number;
  far: number;
  /** How far it has rolled in its life: for turning it. */
  way: number;
  hit: Set<Enemy>;
  img: Phaser.GameObjects.Image;
}

/** A swing of the Scythe on its way through the grain. */
interface Swing extends Vec2 {
  dir: number;
  since: number;
  /** How far it reaches, and how far it has cut. */
  reach: number;
  cut: number;
}

const CELL = 60;
/** How wide the Scythe cuts to either side. */
const BLADE = 40;

/**
 * The Summer Fields in August. Standing grain holds back the kiwi and whoever isn't at home in it; blasts and the Scythe mow
 * it, and every ear is a little more breath for the Kiwi Call. Round bales roll off at a push, over whoever is in the way.
 */
export class FieldsHazard extends Hazard {
  private tufts: Tuft[] = [];
  private grid = new Map<string, Tuft[]>();
  private bales: Bale[] = [];
  private taught = false;
  private swings = new Map<object, Swing>();

  constructor(host: HazardHost, ground: Ground) {
    super(host);
    const { rng, spawn, clear } = ground;
    pools(ground, F.patches, F.minRadius, F.maxRadius).forEach((p, i) => {
      const kind = i % 2 ? 'barley' : 'wheat';
      for (const q of sow(p, F.tuftPx, rng)) {
        const img = host.scene.add.image(q.x, q.y, kind).setDepth(6).setRotation((rng() - 0.5) * 0.7);
        const tuft: Tuft = { ...q, kind, at: null, img };
        this.tufts.push(tuft);
        const key = `${Math.floor(q.x / CELL)},${Math.floor(q.y / CELL)}`;
        this.grid.set(key, [...(this.grid.get(key) ?? []), tuft]);
      }
    });
    for (let tries = 0; tries < 900 && this.bales.length < F.bales; tries++) {
      const p = { x: 120 + rng() * (WORLD.width - 240), y: 120 + rng() * (WORLD.height - 240) };
      if (!clear(p.x, p.y, 20) || Math.hypot(p.x - spawn.x, p.y - spawn.y) < 170 || this.inGrain(p, 50) || this.bales.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < F.apartPx)) continue;
      const img = host.scene.add.image(p.x, p.y, 'round-bale').setDepth(7);
      this.bales.push({ ...p, home: p, state: 'rest', since: 0, from: p, dir: rng() * 6.28, far: 0, way: 0, hit: new Set(), img });
    }
  }

  describe(): Partial<MapDescription> {
    return { grain: this.tufts.map(({ x, y, kind }) => ({ x, y, kind })) };
  }

  view(): TerrainView {
    const { now } = this.host;
    return {
      grain: this.tufts.map((q) => grownAt(now, q.at, F.regrowMs, F.sproutMs)),
      bales: this.bales.map((b) => ({ x: b.x, y: b.y, dir: b.dir, way: b.way, size: b.state === 'gone' ? 0 : Math.min(1, (now - b.since) / 350 + (b.state === 'roll' || !b.since ? 1 : 0)) })),
    };
  }

  speedAt(at: Vec2): number {
    return this.inGrain(at, F.wadePx) ? F.speedMul : 1;
  }

  onBlast(at: Vec2, radius: number): void {
    this.mow(at, radius * 0.85);
    for (const b of this.bales) if (b.state === 'rest' && Math.hypot(b.x - at.x, b.y - at.y) < radius + F.baleRadius) this.push(b, Math.atan2(b.y - at.y, b.x - at.x));
  }

  update(now: number): void {
    const { host } = this;
    const { kiwi } = host;
    for (const q of this.tufts) {
      if (q.at === null) continue;
      const k = grownAt(now, q.at, F.regrowMs, F.sproutMs);
      q.img.setTexture(k > 0 ? q.kind : 'stubble').setScale(k > 0 ? 0.3 + 0.7 * k : 1);
      if (k >= 1) q.at = null;
    }
    const shots = host.shots();
    for (const s of shots) if (s.texture?.key === 'scythe' && !this.swings.has(s)) this.swing(s);
    this.swings.forEach((s, shot) => this.cut(s, now) && !shots.includes(shot as (typeof shots)[0]) && this.swings.delete(shot));
    if (host.fighting && this.speedAt(kiwi) < 1) this.tell(t('Ripe grain!'), t('It slows you down, but nothing that lives here. Mow it: every ear charges the Kiwi Call'));

    for (const b of this.bales) {
      if (b.state === 'gone') {
        if (now - b.since < F.newBaleMs || Math.hypot(b.home.x - kiwi.x, b.home.y - kiwi.y) < 90) continue;
        Object.assign(b, { x: b.home.x, y: b.home.y, state: 'rest', since: now });
        b.img.setPosition(b.x, b.y).setVisible(true).setScale(1);
      } else if (b.state === 'rest') this.wait(b, shots, now);
      else this.roll(b, now);
    }
  }

  private wait(b: Bale, shots: readonly (Vec2 & { rotation: number })[], now: number): void {
    const { host } = this;
    const { kiwi } = host;
    const d = Math.hypot(b.x - kiwi.x, b.y - kiwi.y);
    if (!this.taught && this.told && host.fighting && d < 230) {
      this.taught = true;
      host.announce(t('Round bales!'), t('Push one or shoot it: it rolls right over predators'));
    }
    const shot = shots.find((s) => Math.hypot(s.x - b.x, s.y - b.y) < F.baleRadius + 8);
    if (shot) this.push(b, shot.rotation);
    else if (d < F.baleRadius + KIWI.radius + 2) this.push(b, Math.atan2(b.y - kiwi.y, b.x - kiwi.x));
    else if (!b.since || now - b.since > 350)
      for (const e of host.enemies()) {
        // Predators go round it.
        const gap = F.baleRadius + e.stats.radius * 0.8 - Math.hypot(e.x - b.x, e.y - b.y);
        if (gap <= 0 || e.untargetable || e.flies || e.lift > 0.3) continue;
        const a = Math.atan2(e.y - b.y, e.x - b.x);
        e.setPosition(e.x + Math.cos(a) * gap * 0.5, e.y + Math.sin(a) * gap * 0.5);
      }
  }

  private push(b: Bale, dir: number): void {
    Object.assign(b, { state: 'roll', since: this.host.now, from: { x: b.x, y: b.y }, dir, far: 0 });
    b.hit.clear();
    this.host.play('baleRoll', b);
  }

  private roll(b: Bale, now: number): void {
    const { host } = this;
    const far = rolled(now - b.since, F.baleSpeed, F.baleMs);
    b.way += far - b.far;
    b.far = far;
    b.x = b.from.x + Math.cos(b.dir) * far;
    b.y = b.from.y + Math.sin(b.dir) * far;
    b.img.setPosition(b.x, b.y).setRotation(b.dir).setScale(1 + 0.05 * Math.sin(b.way / 9), 1);
    this.mow(b, F.baleRadius);
    for (const e of host.enemies()) {
      if (e.untargetable || b.hit.has(e) || e.lift > 1 || Math.hypot(e.x - b.x, e.y - b.y) > F.baleRadius + e.stats.radius) continue;
      b.hit.add(e);
      host.play('thunk', b);
      host.hurtEnemy(e, F.baleDamage);
      if (!e.active) continue;
      e.crack(now);
      e.shock(F.baleDazeMs, now);
    }
    const m = F.baleRadius;
    const out = b.x < m || b.y < m || b.x > WORLD.width - m || b.y > WORLD.height - m;
    if (now - b.since < F.baleMs * 0.92 && !out && !host.blocked(b.x, b.y, m * 0.55)) return;
    b.state = 'gone';
    b.since = now;
    b.img.setVisible(false);
    host.emit({ type: 'straw', x: b.x, y: b.y, radius: 60 });
    host.play('leaves', b);
  }

  private near(at: Vec2, px: number, fn: (q: Tuft, d: number) => boolean | void): boolean {
    const [x0, x1, y0, y1] = [at.x - px, at.x + px, at.y - px, at.y + px].map((v) => Math.floor(v / CELL));
    for (let i = x0; i <= x1; i++)
      for (let j = y0; j <= y1; j++)
        for (const q of this.grid.get(`${i},${j}`) ?? []) {
          const d = Math.hypot(q.x - at.x, q.y - at.y);
          if (d <= px && fn(q, d)) return true;
        }
    return false;
  }

  private inGrain(at: Vec2, px: number): boolean {
    return this.near(at, px, (q) => q.at === null);
  }

  /** Follows the swing by the clock, from the kiwi on: on a slow device the blade itself is gone after a frame or two. */
  private swing(shot: Vec2 & { rotation: number }): void {
    const { kiwi, now } = this.host;
    const gone = Math.hypot(shot.x - kiwi.x, shot.y - kiwi.y);
    const from = gone < WEAPONS.scythe.rangePx ? kiwi : shot;
    this.swings.set(shot, { x: from.x, y: from.y, dir: shot.rotation, since: now, reach: WEAPONS.scythe.rangePx, cut: 0 });
  }

  /** true: it is through. */
  private cut(s: Swing, now: number): boolean {
    const far = Math.min(s.reach, (WEAPONS.scythe.bulletSpeed * (now - s.since)) / 1000 + BLADE);
    while (s.cut < far) {
      s.cut = Math.min(far, s.cut + BLADE / 2);
      const at = { x: s.x + Math.cos(s.dir) * s.cut, y: s.y + Math.sin(s.dir) * s.cut };
      if (this.host.blocked(at.x, at.y, 4)) s.reach = s.cut;
      else this.mow(at, BLADE);
      if (s.reach === s.cut) return true;
    }
    return s.cut >= s.reach;
  }

  private mow(at: Vec2, px: number): void {
    const { host } = this;
    let n = 0;
    this.near(at, px, (q) => {
      if (q.at !== null) return;
      q.at = host.now;
      n++;
    });
    if (!n) return;
    host.chargeCall(n * F.callPerTuft);
    host.emit({ type: 'straw', x: at.x, y: at.y, radius: Math.min(px, 20 + n * 5) });
    host.play('mow', at);
  }
}
