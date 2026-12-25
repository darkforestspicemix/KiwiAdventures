import * as THREE from 'three';
import type { MapDescription, TerrainView } from '../view/types';
import { model } from './assets';
import { headingToYaw, PX_PER_UNIT } from './coords';
import { glow } from './glow';
import { geo } from './materials';
import type { Particles } from './particles';
import { dress } from './sculpted';

/** The Summer Fields: grain that falls and grows again, bales that roll, and what is thrown about there. */

const u = (px: number) => px / PX_PER_UNIT;

function part(geometry: THREE.BufferGeometry, material: THREE.Material, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const lit = (color: number, roughness = 0.6, shine = 0) => new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: shine, side: THREE.DoubleSide });

/** So many tufts of one kind, near one another, in one draw. */
interface Stand {
  /** Which tufts of the map these are. */
  ids: number[];
  ripe: THREE.InstancedMesh[];
  cut: THREE.InstancedMesh[];
}

const CELL = 15;

export class Harvest {
  readonly group = new THREE.Group();
  private stands: Stand[] = [];
  private spots: { x: number; z: number; rot: number; s: number; was: number; bend: number; way: number }[];
  private bales: { root: THREE.Group; roll: THREE.Object3D; yaw: number }[] = [];

  constructor(grain: MapDescription['grain']) {
    this.spots = grain.map((p, i) => ({ x: u(p.x), z: u(p.y), rot: i * 2.39996, s: 0.95 + ((i * 7919) % 100) / 420, was: -1, bend: 0, way: 0 }));
    const cells = new Map<string, number[]>();
    grain.forEach((p, i) => {
      const k = `${p.kind},${Math.floor(this.spots[i].x / CELL)},${Math.floor(this.spots[i].z / CELL)}`;
      cells.set(k, [...(cells.get(k) ?? []), i]);
    });
    const dressed = new Map<string, THREE.Mesh[]>();
    const parts = (name: string): THREE.Mesh[] => {
      const known = dressed.get(name);
      if (known) return known;
      const src = model(name);
      const out: THREE.Mesh[] = [];
      if (src) {
        const root = src.clone(true);
        dress(root, 0.3);
        root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
      } else out.push(new THREE.Mesh(new THREE.ConeGeometry(0.4, name === 'stubble' ? 0.2 : 1.3, 5).translate(0, name === 'stubble' ? 0.1 : 0.65, 0), lit(name === 'barley' ? 0xe8d890 : 0xe0a830)));
      dressed.set(name, out);
      return out;
    };
    for (const [k, ids] of cells) {
      const make = (name: string, cast: boolean) =>
        parts(name).map((p) => {
          const m = new THREE.InstancedMesh(p.geometry, p.material, ids.length);
          m.castShadow = cast;
          m.receiveShadow = true;
          // Its bounds: where the tufts stand, however low they are now.
          const box = new THREE.Box3();
          for (const i of ids) box.expandByPoint(V.set(this.spots[i].x, 0.8, this.spots[i].z));
          m.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
          m.boundingSphere.radius += 1.6;
          this.group.add(m);
          return m;
        });
      this.stands.push({ ids, ripe: make(k.split(',')[0], true), cut: make('stubble', false) });
    }
  }

  update(view: TerrainView, now: number, dt: number, kiwi: THREE.Vector3, smoke: Particles): void {
    if (view.grain) this.grow(view.grain, dt, kiwi);
    view.bales?.forEach((b, i) => {
      const bale = (this.bales[i] ??= this.bale());
      bale.root.visible = b.size > 0;
      if (!bale.root.visible) return;
      const want = headingToYaw(b.dir);
      bale.yaw += Math.atan2(Math.sin(want - bale.yaw), Math.cos(want - bale.yaw)) * Math.min(1, dt / 60);
      const r = 1.28;
      bale.root.position.set(u(b.x), r * b.size, u(b.y));
      bale.root.rotation.y = bale.yaw;
      bale.root.scale.setScalar(r * b.size);
      const way = u(b.way);
      const moved = way - ((bale.root.userData.way as number) ?? 0);
      bale.root.userData.way = way;
      bale.roll.rotation.z = -way / r;
      if (moved > 0.05) smoke.burst({ n: 1, at: V.set(u(b.x), 0.3, u(b.y)).clone(), color: 0xe8c878, speed: 1.5, up: 1.5, size: 0.8, grow: 1.4, life: 500, alpha: 0.4, gravity: 0, drag: 2, spread: 0.8 }, now);
    });
  }

  private grow(grain: number[], dt: number, kiwi: THREE.Vector3): void {
    for (const { ids, ripe, cut } of this.stands) {
      let changed = false;
      ids.forEach((id, i) => {
        const p = this.spots[id];
        const g = grain[id] ?? 1;
        // Whoever wades through it pushes it aside.
        const [dx, dz] = [p.x - kiwi.x, p.z - kiwi.z];
        const d = Math.hypot(dx, dz);
        const push = d < 1.7 && g > 0 ? 0.75 * (1 - d / 1.7) : 0;
        if (push > 0.02) p.way = Math.atan2(dz, dx);
        const bend = p.bend + (push - p.bend) * Math.min(1, dt / (push > p.bend ? 50 : 260));
        if (g === p.was && Math.abs(bend - p.bend) < 0.002) return;
        p.bend = bend;
        p.was = g;
        changed = true;
        const s = p.s * (g > 0 ? 0.25 + 0.75 * g : 0);
        // Tipped over away from the kiwi: about the level axis across the way it goes.
        Q.setFromAxisAngle(V.set(Math.sin(p.way), 0, -Math.cos(p.way)), -bend).multiply(Q1.setFromAxisAngle(UP, p.rot));
        M.compose(V.set(p.x, 0, p.z), Q, S.set(s, s * (1 - 0.25 * bend), s));
        for (const m of ripe) m.setMatrixAt(i, M);
        const low = g > 0 ? 0 : 1.1;
        M.compose(V.set(p.x, 0.02, p.z), Q1, S.set(low, low, low));
        for (const m of cut) m.setMatrixAt(i, M);
      });
      if (changed) for (const m of [...ripe, ...cut]) m.instanceMatrix.needsUpdate = true;
    }
  }

  private bale(): { root: THREE.Group; roll: THREE.Object3D; yaw: number } {
    const root = new THREE.Group();
    const src = model('roundbale');
    const roll = src ? src.clone(true) : part(geo('baleFallback', () => new THREE.CylinderGeometry(1, 1, 1.24, 24).rotateX(Math.PI / 2)), lit(0xe0b850, 0.9));
    if (src) dress(roll, 0.35);
    root.add(roll);
    this.group.add(root);
    return { root, roll, yaw: 0 };
  }
}
const M = new THREE.Matrix4();
const [V, S] = [new THREE.Vector3(), new THREE.Vector3()];
const [Q, Q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
const UP = new THREE.Vector3(0, 1, 0);

/** One plump, white-hot grain, about to pop. */
export function grainShot(): THREE.Object3D {
  const g = new THREE.Group();
  const corn = part(geo('grainShot', () => new THREE.SphereGeometry(0.17, 12, 9).scale(1.75, 0.95, 0.95)), lit(0xffb428, 0.35, 0.9), false);
  const seam = part(geo('grainSeam', () => new THREE.SphereGeometry(0.17, 10, 6).scale(1.5, 0.98, 0.16)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0b0).multiplyScalar(1.7) }), false);
  const tail = part(geo('grainTail', () => new THREE.ConeGeometry(0.10, 0.9, 8).rotateZ(Math.PI / 2).translate(-0.6, 0, 0)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa830).multiplyScalar(1.3), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), false);
  const halo = glow(0xffc040, 1.4, 0.55);
  g.add(corn, seam, tail, halo);
  g.children.forEach((o) => (o.position.y = 1.1));
  return g;
}

/** A blade of light in a half circle, sweeping low over the ground, with chaff in its wake. */
export function scytheShot(): THREE.Object3D {
  const g = new THREE.Group();
  const crescent = (r: number, wide: number, arc: number) => {
    const s = new THREE.Shape();
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * arc;
      const [x, y] = [Math.cos(a) * r - r, Math.sin(a) * r];
      if (i) s.lineTo(x, y);
      else s.moveTo(x, y);
    }
    for (let i = n; i >= 0; i--) {
      const a = (i / n - 0.5) * arc;
      const q = r - wide * Math.cos((i / n - 0.5) * Math.PI) ** 0.8;
      s.lineTo(Math.cos(a) * q - r, Math.sin(a) * q);
    }
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  };
  const trail = part(geo('scytheTrail', () => crescent(2.35, 1.5, 2.5)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd870).multiplyScalar(1.1), transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), false);
  const steel = part(geo('scytheSteel', () => crescent(2.35, 0.55, 2.35)), new THREE.MeshStandardMaterial({ color: 0xf0f6ff, metalness: 0.7, roughness: 0.18, emissive: 0xfff0c8, emissiveIntensity: 0.75, side: THREE.DoubleSide }));
  const edge = part(geo('scytheEdge', () => crescent(2.4, 0.13, 2.4)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(2.4), side: THREE.DoubleSide }), false);
  edge.position.y = 0.03;
  trail.position.set(-0.35, -0.03, 0);
  const blade = new THREE.Group();
  blade.add(trail, steel, edge);
  blade.position.set(0.5, 0.85, 0);
  blade.rotation.z = 0.10;
  const halo = glow(0xffe0a0, 3.6, 0.3);
  halo.position.set(0.2, 0.9, 0);
  g.add(blade, halo);
  return g;
}

/** One of its best tail feathers: barred, and red at the point like all that hurts the kiwi. */
export function plumeShot(): THREE.Object3D {
  const g = new THREE.Group();
  const vane = geo('plumeVane', () => {
    const p = new THREE.PlaneGeometry(1.9, 0.44, 16, 2).rotateX(-Math.PI / 2);
    const at = p.getAttribute('position');
    const col: number[] = [];
    for (let i = 0; i < at.count; i++) {
      const k = at.getX(i) / 1.9 + 0.5; // 0 at the quill's end, 1 at the point
      const wide = Math.min(1, (1 - k) * 2.4) ** 0.7 * (0.5 + 0.5 * Math.min(1, k * 3));
      at.setZ(i, at.getZ(i) * wide);
      at.setY(i, Math.abs(at.getZ(i)) * 0.35);
      const bar = Math.sin(k * 34) > 0.35;
      const hot = Math.max(0, (k - 0.72) / 0.28);
      const c = new THREE.Color(bar ? 0x2a1206 : 0xc87a30).lerp(new THREE.Color(0xff3a10), hot);
      col.push(c.r, c.g, c.b);
    }
    p.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    p.computeVertexNormals();
    return p;
  });
  const feather = part(vane, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x8a2a08, emissiveIntensity: 0.6 }));
  const quill = part(geo('plumeQuill', () => new THREE.CylinderGeometry(0.018, 0.035, 2.1, 6).rotateZ(-Math.PI / 2)), lit(0xfff0c0, 0.5, 0.4), false);
  feather.position.y = quill.position.y = 1.05;
  quill.position.y += 0.02;
  const halo = glow(0xff4a18, 1.8, 0.6);
  halo.position.set(0.7, 1.05, 0);
  g.add(feather, quill, halo);
  return g;
}

/** One poppy petal: a crumpled fan along +X, a unit long. */
const silk = () =>
  geo('poppyPetal', () => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 14).translate(0.5, 0, 0).rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    const col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const a = p.getZ(i) * 2.1; // spread like a fan
      const rim = 1 - 0.10 * Math.abs(p.getZ(i) * 2) ** 4 + 0.025 * Math.sin(a * 13);
      const r = x * rim;
      p.setXYZ(i, Math.cos(a) * r, 0.30 * r * r + 0.045 * x * Math.sin(a * 11 + x * 4) + 0.10 * x * a * a, Math.sin(a) * r);
      const c = new THREE.Color(0xff2a10).lerp(new THREE.Color(0xff6a30), Math.max(0, x - 0.8) * 3);
      if (x < 0.34) c.lerp(new THREE.Color(0x16040c), 1 - Math.max(0, x - 0.2) / 0.14);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });

/** A poppy, half shut as it is thrown. `userData.head` turns, and `openPoppy` spreads it out. */
export function poppy(): THREE.Object3D {
  const g = new THREE.Group();
  const stem = part(geo('poppyStem', () => new THREE.CylinderGeometry(0.05, 0.07, 1, 7).translate(0, 0.5, 0)), lit(0x5a8a34, 0.7, 0.05));
  const head = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: 0xff2408, emissiveIntensity: 0.28 });
  const petals: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const p = part(silk(), red, i % 2 === 0);
    p.scale.setScalar(i % 2 ? 1.02 : 1.14);
    p.rotation.order = 'YXZ';
    p.rotation.y = (i / 6) * Math.PI * 2;
    p.position.y = i % 2 ? 0.05 : 0;
    petals.push(p);
    head.add(p);
  }
  const pod = part(geo('poppyPod', () => new THREE.SphereGeometry(0.2, 16, 12).scale(1, 0.95, 1).translate(0, 0.16, 0)), lit(0x86a860, 0.7, 0.08));
  const lid = part(geo('poppyLid', () => new THREE.CylinderGeometry(0.2, 0.15, 0.05, 12).translate(0, 0.35, 0)), lit(0x3a2038, 0.8, 0.05));
  const threads = new THREE.InstancedMesh(geo('poppyThread', () => new THREE.SphereGeometry(0.035, 6, 5)), lit(0x2a1030, 0.6, 0.1), 44);
  for (let i = 0; i < 44; i++) {
    const r = 0.27 + 0.13 * ((i * 7) % 10) / 10;
    threads.setMatrixAt(i, M.makeTranslation(Math.cos(i * 2.4) * r, 0.17 + 0.06 * ((i * 3) % 5) / 5, Math.sin(i * 2.4) * r));
  }
  head.add(pod, lid, threads);
  head.position.y = 0.95;
  const halo = glow(0xff4a28, 3, 0.3);
  halo.position.y = 1.1;
  halo.material.depthTest = false;
  g.add(stem, head, halo);
  head.userData.petals = petals;
  g.userData = { head };
  openPoppy(head, 1);
  return g;
}

/** Shut in the hand, wide open at its full size. */
export function openPoppy(head: THREE.Object3D, size: number): void {
  const open = Math.min(1, Math.max(0, (size - 1) / 2.4));
  for (const p of head.userData.petals as THREE.Object3D[]) p.rotation.z = 0.95 * (1 - open);
}

/** What a sand lizard leaves behind, in joints, so that it can wriggle. */
export function lizardTail(): THREE.Object3D {
  const g = new THREE.Group();
  const green = lit(0x3f9a2c, 0.55, 0.06);
  const dark = lit(0x2a5a1c, 0.6, 0.04);
  let at: THREE.Object3D = g;
  const joints: THREE.Object3D[] = [];
  for (let i = 0; i < 9; i++) {
    const r = 0.19 * (1 - i / 9.6);
    const j = new THREE.Group();
    j.position.set(i ? -0.21 : 0.75, i ? 0 : 0.2, 0);
    const m = part(geo('tailJoint', () => new THREE.SphereGeometry(1, 12, 9)), i % 2 ? dark : green);
    m.scale.set(0.17, r, r);
    j.add(m);
    at.add(j);
    at = j;
    joints.push(j);
  }
  const wound = part(geo('tailJoint', () => new THREE.SphereGeometry(1, 12, 9)), lit(0xd84a3a, 0.4, 0.15), false);
  wound.scale.set(0.05, 0.13, 0.13);
  wound.position.x = 0.15;
  joints[0].add(wound);
  g.userData.joints = joints;
  return g;
}

export function lashTail(item: THREE.Object3D, time: number): void {
  item.traverse((o) => {
    const joints = o.userData.joints as THREE.Object3D[] | undefined;
    joints?.forEach((j, i) => i && (j.rotation.y = 0.42 * Math.sin(time / 38 - i * 0.75)));
  });
}

/** A puddle nobody should stand in, one unit across the middle. */
export function toxicPool(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const shape = geo('toxicPool', () => {
    const g = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    const col: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const a = Math.atan2(z, x);
      const r = Math.hypot(x, z) * (1 + 0.10 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 9));
      p.setXYZ(i, Math.cos(a) * r, 0, Math.sin(a) * r);
      const c = new THREE.Color(r > 0.1 ? 0x2c5e04 : 0x8ad018);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  });
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, emissive: 0x3a9008, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, depthWrite: false }));
}
