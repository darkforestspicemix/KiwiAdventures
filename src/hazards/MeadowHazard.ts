import type Phaser from 'phaser';
import { MEADOW as M, WORLD } from '../config/balance';
import { t } from '../i18n';
import { nectarAt } from '../systems/meadow';
import type { Vec2 } from '../systems/movement';
import type { MapDescription, TerrainView } from '../view/types';
import { Hazard, type Ground, type HazardHost } from './Hazard';

interface Bloom extends Vec2 {
  kind: 'bell' | 'puff';
  /** When it was last drunk from, or burst. null: never yet. */
  at: number | null;
  img: Phaser.GameObjects.Image;
  shine: Phaser.GameObjects.Image | null;
}

/**
 * The Spring Meadow is on the kiwi's side, for once. Nectar bells fill up and do it good; puffblooms burst when they are
 * shot at, and the pollen makes every predator around sneeze until it sees stars.
 */
export class MeadowHazard extends Hazard {
  private blooms: Bloom[] = [];

  constructor(host: HazardHost, { rng, spawn, clear }: Ground) {
    super(host);
    const add = (kind: Bloom['kind'], n: number) => {
      for (let tries = 0, placed = 0; tries < 900 && placed < n; tries++) {
        const p = { x: 100 + rng() * (WORLD.width - 200), y: 100 + rng() * (WORLD.height - 200) };
        if (!clear(p.x, p.y, -5) || Math.hypot(p.x - spawn.x, p.y - spawn.y) < 180 || this.blooms.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < M.apartPx)) continue;
        const bell = kind === 'bell';
        const img = host.scene.add.image(p.x, p.y, bell ? 'nectar-bell' : 'puffbloom').setDepth(bell ? 4 : 7);
        const shine = bell ? host.scene.add.image(p.x, p.y, 'soft-light').setTint(0xffd050).setDepth(4.5) : null;
        this.blooms.push({ ...p, kind, at: null, img, shine });
        placed++;
      }
    };
    add('bell', M.bells);
    add('puff', M.puffs);
  }

  describe(): Partial<MapDescription> {
    return { blooms: this.blooms.map(({ x, y, kind }) => ({ x, y, kind })) };
  }

  view(): TerrainView {
    const { now } = this.host;
    return { blooms: this.blooms.map((b) => this.full(b, now)) };
  }

  private full(b: Bloom, now: number): number {
    return nectarAt(now, b.at, b.kind === 'bell' ? M.refillMs : M.regrowMs);
  }

  onBlast(at: Vec2, radius: number): void {
    const { now } = this.host;
    for (const b of this.blooms) if (b.kind === 'puff' && this.full(b, now) >= 1 && Math.hypot(b.x - at.x, b.y - at.y) <= radius + M.puffPx) this.burst(b);
  }

  update(now: number): void {
    const { host } = this;
    const shots = host.shots();
    for (const b of this.blooms) {
      const full = this.full(b, now);
      if (b.kind === 'bell') {
        b.shine!.setAlpha(full >= 1 ? 0.65 + 0.2 * Math.sin(now / 260) : full * 0.25).setScale(0.35 + 0.4 * full);
        if (full >= 1 && Math.hypot(b.x - host.kiwi.x, b.y - host.kiwi.y) < M.bellPx && host.healKiwi(M.nectar)) {
          b.at = now;
          host.play('sip', b);
          host.emit({ type: 'hit', x: b.x, y: b.y, tint: 0xffd050 });
          host.scene.tweens.add({ targets: b.img, scale: { from: 1.25, to: 1 }, duration: 420, ease: 'Back.Out' });
        }
        continue;
      }
      b.img.setTexture(full >= 1 ? 'puffbloom' : 'puffbloom-bare').setScale(full >= 1 ? 1 + 0.03 * Math.sin(now / 300 + b.x) : 0.6 + 0.4 * full);
      if (full < 1) continue;
      if (host.fighting && Math.hypot(b.x - host.kiwi.x, b.y - host.kiwi.y) < 260) this.tell(t('Puffblooms!'), t('Shoot one while predators are close: the pollen makes them dizzy. Golden bells hold nectar'));
      if (shots.some((s) => Math.hypot(s.x - b.x, s.y - b.y) < M.puffPx)) this.burst(b);
    }
  }

  private burst(b: Bloom): void {
    const { host } = this;
    b.at = host.now;
    host.pollen(b, M.pollenPx);
    host.play('pollen', b);
    for (const e of host.enemies()) {
      if (e.untargetable || Math.hypot(e.x - b.x, e.y - b.y) > M.pollenPx + e.stats.radius * 0.5) continue;
      host.hurtEnemy(e, M.pollenDamage);
      if (e.active) e.shock(M.dazeMs, host.now); // a boss: a moment of weakness
    }
  }
}
