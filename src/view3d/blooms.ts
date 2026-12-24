import * as THREE from 'three';
import type { MapDescription } from '../view/types';
import { model } from './assets';
import { PX_PER_UNIT } from './coords';
import { glow, glowMap } from './glow';
import { geo } from './materials';
import type { Particles } from './particles';
import { dress } from './sculpted';

/** The Spring Meadow: flowers that do something, and what the kiwi and the Great Hornet shoot there. */

const u = (px: number) => px / PX_PER_UNIT;

function part(geometry: THREE.BufferGeometry, material: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const lit = (color: number, roughness = 0.6, shine = 0) => new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: shine, side: THREE.DoubleSide });

/** One petal along +X, a unit long, cupped and round at the tip. */
const petal = () =>
  geo('bloomPetal', () => {
    const g = new THREE.PlaneGeometry(1, 1, 8, 4).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const wide = 0.16 * (1 - x) + 1.25 * x ** 0.6 * Math.sqrt(Math.max(0, 1 - x ** 3));
      const z = p.getZ(i) * wide * 0.62;
      p.setXYZ(i, x, 0.5 * z * z + 0.18 * Math.sin(x * 2.4), z);
    }
    g.computeVertexNormals();
    return g;
  });

/** Nectar bells and puffblooms, as full or as spent as the game says. */
export class Blooms {
  readonly group = new THREE.Group();
  private items: { at: THREE.Vector3; kind: 'bell' | 'puff'; now: number; nectar?: THREE.Mesh; ball?: THREE.Object3D; shine: THREE.Sprite; pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }[];

  constructor(blooms: MapDescription['blooms']) {
    this.items = blooms.map(({ x, y, kind }, i) => {
      const at = new THREE.Vector3(u(x), 0, u(y));
      const bell = kind === 'bell';
      const place = (name: string, s: number, y0 = 0): THREE.Object3D => {
        const src = model(name);
        const m = src ? src.clone(true) : part(geo('bloomFallback', () => new THREE.SphereGeometry(0.8, 14, 10)), lit(bell ? 0x7a50e0 : 0xffc030));
        if (src) dress(m, 0.5, 'pollen');
        m.position.set(at.x, y0, at.z);
        m.scale.setScalar(s);
        m.rotation.y = i * 2.4;
        this.group.add(m);
        return m;
      };
      const pool = new THREE.Mesh(geo('lampPool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowMap(), color: 0xffb030, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.scale.set(bell ? 8 : 6, 1, bell ? 8 : 6);
      pool.position.set(at.x, 0.07, at.z);
      const shine = glow(0xffc040, bell ? 2.6 : 3.4, 0.4);
      shine.position.set(at.x, bell ? 0.7 : 1.5, at.z);
      this.group.add(pool, shine);
      const item = { at, kind, now: 1, shine, pool };
      if (bell) {
        place('nectarbell', 1.15);
        const nectar = part(geo('nectar', () => new THREE.CircleGeometry(0.60, 26).rotateX(-Math.PI / 2)), new THREE.MeshStandardMaterial({ color: 0xffa818, roughness: 0.08, emissive: 0xff9a10, emissiveIntensity: 1.1 }), false);
        nectar.position.set(at.x, 0.4, at.z);
        this.group.add(nectar);
        return { ...item, nectar };
      }
      place('puffleaf', 1.1);
      return { ...item, ball: place('puffball', 0.95, 1.45) };
    });
  }

  update(full: number[], now: number, dt: number, sparks: Particles): void {
    this.items.forEach((b, i) => {
      const f = full[i] ?? 1;
      b.now += (f - b.now) * Math.min(1, dt / 130);
      const k = b.now;
      const ripe = f >= 1;
      const beat = 0.85 + 0.15 * Math.sin(now / 280 + i);
      if (b.nectar) {
        b.nectar.position.y = 0.10 + 0.34 * k;
        b.nectar.scale.setScalar(Math.max(0.01, 0.55 + 0.45 * k));
        b.nectar.visible = k > 0.04;
        (b.nectar.material as THREE.MeshStandardMaterial).emissiveIntensity = ripe ? 1.3 * beat : 0.35;
      }
      if (b.ball) {
        const s = 0.95 * (k < 1 ? Math.max(0.12, k * 0.8) : 1 + 0.025 * Math.sin(now / 300 + i * 2));
        b.ball.scale.setScalar(s);
        b.ball.position.y = 0.72 + 0.78 * s;
        b.ball.rotation.z = 0.05 * Math.sin(now / 700 + i);
      }
      b.shine.material.opacity = (ripe ? 0.42 : 0.10) * beat * k;
      b.pool.material.opacity = (ripe ? 0.42 : 0.08) * beat * k;
      if (ripe && Math.random() < dt / 700) sparks.burst({ n: 1, at: b.at.clone().setY(b.nectar ? 0.7 : 1.6), color: 0xffd060, speed: 0.6, up: 1.2, size: 0.11, life: 1500, gain: 2.2, gravity: -0.15, drag: 0.8, spread: 0.8 }, now);
    });
  }
}

/** A seed under its parachute, lit from within. */
export function dandelionShot(): THREE.Object3D {
  const g = new THREE.Group();
  const seed = part(geo('dandSeed', () => new THREE.SphereGeometry(0.12, 10, 8).scale(1.9, 0.8, 0.8)), lit(0xc07a28, 0.6, 0.5), false);
  seed.position.x = 0.28;
  g.add(seed);
  const rays = geo('dandRays', () => {
    const pts: number[] = [];
    for (let i = 0; i < 30; i++) {
      const a = i * 2.39996;
      const q = Math.sqrt((i + 0.5) / 30);
      const tip = [-0.55 + 0.32 * q * q, Math.cos(a) * q * 0.46, Math.sin(a) * q * 0.46];
      pts.push(0.15, 0, 0, ...tip);
      for (let j = 0; j < 4; j++) pts.push(...tip, tip[0] - 0.06, tip[1] + Math.cos(j * 1.57 + a) * 0.10, tip[2] + Math.sin(j * 1.57 + a) * 0.10);
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  });
  const fluff = new THREE.Group();
  fluff.add(new THREE.LineSegments(rays, new THREE.LineBasicMaterial({ color: new THREE.Color(0xfff4d0).multiplyScalar(1.7), transparent: true, opacity: 0.95 })));
  g.add(fluff);
  g.children.forEach((o) => (o.position.y = 1.1));
  const halo = glow(0xffe08a, 1.9, 0.5);
  halo.position.set(-0.25, 1.1, 0);
  g.add(halo);
  return g;
}

/** Jaws made of petals. They snap as they fly (`userData.jaws`). */
export function snapdragonShot(): THREE.Object3D {
  const g = new THREE.Group();
  const jaws = (up: number, color: number, tip: number) => {
    const j = new THREE.Group();
    for (const [turn, s] of [[-0.5, 1.25], [0.5, 1.25], [0, 1.5]]) {
      const p = part(petal(), lit(s > 1.3 ? tip : color, 0.45, 0.45), false);
      p.scale.set(s, s * up, s * 1.15);
      p.rotation.y = turn;
      j.add(p);
    }
    for (const z of [-0.36, -0.12, 0.12, 0.36]) {
      const t = part(geo('snapTooth', () => new THREE.ConeGeometry(0.07, 0.24, 6)), lit(0xfff4d8, 0.4, 0.5), false);
      t.position.set(1.12 - Math.abs(z) * 0.5, 0.05 * up, z);
      t.rotation.z = up > 0 ? Math.PI : 0;
      j.add(t);
    }
    j.rotation.z = up * 0.42;
    return j;
  };
  const top = jaws(1, 0xe02a80, 0xff5aa8);
  const low = jaws(-1, 0xf06a20, 0xff9a40);
  const mouth = new THREE.Group();
  mouth.add(top, low, part(geo('snapCup', () => new THREE.SphereGeometry(0.24, 12, 10)), lit(0x5aa030, 0.6, 0.2), false));
  mouth.position.y = 1.0;
  const halo = glow(0xff6ab0, 3, 0.4);
  halo.position.set(0.5, 1, 0);
  g.add(mouth, halo);
  g.userData.jaws = [top, low];
  return g;
}

/** Fired from the Great Hornet's tail: dark, sharp, and red-hot behind. */
export function stingerShot(): THREE.Object3D {
  const g = new THREE.Group();
  const barb = part(geo('stingerBarb', () => new THREE.ConeGeometry(0.13, 1.15, 8).rotateZ(-Math.PI / 2)), new THREE.MeshStandardMaterial({ color: 0x3a0e04, roughness: 0.25, emissive: 0xff3a08, emissiveIntensity: 0.7 }), false);
  const bulb = part(geo('stingerBulb', () => new THREE.SphereGeometry(0.19, 12, 10)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a20).multiplyScalar(2.2) }), false);
  bulb.position.x = -0.55;
  g.add(barb, bulb);
  g.children.forEach((o) => (o.position.y = 1.05));
  const halo = glow(0xff4a18, 2.1, 0.65);
  halo.position.set(-0.2, 1.05, 0);
  g.add(halo);
  return g;
}

/** A sunflower on a short stem. `userData.head` turns as it grows. */
export function sunflower(): THREE.Object3D {
  const g = new THREE.Group();
  const stem = part(geo('sunStem', () => new THREE.CylinderGeometry(0.09, 0.13, 1.0, 8).translate(0, 0.5, 0)), lit(0x4c8a26, 0.7, 0.05));
  const head = new THREE.Group();
  const gold = lit(0xffb010, 0.5, 0.35);
  const deep = lit(0xf08a08, 0.5, 0.3);
  for (let i = 0; i < 26; i++) {
    const p = part(petal(), i % 2 ? gold : deep, i % 2 === 0);
    p.scale.set(0.72, 0.5, 0.62);
    const a = (i / 26) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.48, i % 2 ? 0.05 : 0, -Math.sin(a) * 0.48);
    p.rotation.y = a;
    head.add(p);
  }
  head.add(part(geo('sunDisc', () => new THREE.SphereGeometry(0.62, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.36, 1)), lit(0x4a240c, 0.8, 0.05)));
  const kernels = new THREE.InstancedMesh(geo('sunKernel', () => new THREE.SphereGeometry(0.045, 6, 5)), lit(0xffc040, 0.4, 0.9), 70);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) {
    const a = i * 2.39996;
    const q = Math.sqrt((i + 0.5) / 70) * 0.58;
    kernels.setMatrixAt(i, m.makeTranslation(Math.cos(a) * q, 0.225 * Math.sqrt(Math.max(0, 1 - (q / 0.62) ** 2)), Math.sin(a) * q));
  }
  head.add(kernels);
  head.position.y = 1.02;
  for (const s of [0, 2.2, 4.3]) {
    const leaf = part(petal(), lit(0x5a9a30, 0.7, 0.05));
    leaf.scale.set(0.85, 0.8, 0.7);
    leaf.position.y = 0.2;
    leaf.rotation.y = s;
    g.add(leaf);
  }
  const halo = glow(0xffc030, 3.4, 0.3);
  halo.position.y = 1.15;
  halo.material.depthTest = false;
  g.add(stem, head, halo);
  g.userData = { head };
  return g;
}
