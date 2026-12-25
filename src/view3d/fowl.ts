import * as THREE from 'three';
import type { CharacterRig } from './characters';
import { blink, clamp, ease, follow, gait, Leg, Spring, step, turn } from './motion';

/** How the Great Pheasant moves (tools/art/fields.py). Same bones-at-rest rules as in rigged.ts. */

type State = Parameters<CharacterRig['animate']>[0];
type Moves = Pick<CharacterRig, 'animate' | 'flinch' | 'die'>;
type Bones = (name: string) => THREE.Object3D;

const REACH = 1.25;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/** Two busy legs, a head that stays put while the body walks under it, short round wings and a tail to be proud of. */
export function fowl(bone: Bones, size: number): Moves {
  const [body, neck, head, jaw, tail, tail2, wingL, wingR, lidL, lidR] = ['body', 'neck', 'head', 'jaw', 'tail', 'tail2', 'wingL', 'wingR', 'lidL', 'lidR'].map(bone);
  const legs = [new Leg(bone('thighL'), bone('shinL'), bone('footL')), new Leg(bone('thighR'), bone('shinR'), bone('footR'))];
  const home = body.position.clone();
  const seed = Math.random() * 10;
  const hit = new Spring(0, 200, 13);
  const land = new Spring(0, 170, 12);
  const swish = new Spring(0, 60, 7);
  const swish2 = new Spring(0, 40, 5.5);
  let phase = 0;
  let speed = 0;
  let dir = 0;
  let spin = 0;
  let yaw0: number | null = null;
  let crouch = 0;
  let run = 0;
  let fan = 0;
  let crow = 0;
  let fly = 0;
  let spent = 0;
  let dead = -1;
  let was = 0;
  const target = new THREE.Vector3();
  const [q, q1] = [new THREE.Quaternion(), new THREE.Quaternion()];
  return {
    flinch: () => void (hit.v += 4),
    die: () => void (dead = 0),
    animate(s: State) {
      const dt = Math.max(1, s.dtMs);
      const t = s.time / 1000;
      const up = s.lift ?? 0;
      speed = follow(speed, s.speed / size, dt, 60);
      if (s.speed > 0.4) dir += turn(dir, s.dir ?? 0) * (1 - Math.exp(-dt / 60));
      const yaw = s.yaw ?? 0;
      spin = follow(spin, clamp(yaw0 === null ? 0 : (turn(yaw0, yaw) / dt) * 1000, -10, 10), dt, 60);
      yaw0 = yaw;
      if (dead >= 0) dead = Math.min(1, dead + dt / 480);
      const d = dead < 0 ? 0 : ease(dead);
      crouch = follow(crouch, s.act === 'crouch' ? 1 : 0, dt, 80);
      run = follow(run, s.act === 'lunge' ? 1 : 0, dt, 70);
      fan = follow(fan, s.pose.endsWith('fan') ? 1 : 0, dt, 90);
      crow = follow(crow, s.pose.endsWith('crow') ? 1 : 0, dt, 90);
      fly = follow(fly, s.pose.endsWith('fly') ? 1 : 0, dt, 60);
      spent = follow(spent, s.pose.endsWith('spent') ? 1 : 0, dt, 110);
      if (was > 0.4 && up < 0.05) land.v -= 7;
      was = up;
      const sink = land.update(0, dt);
      const h = hit.update(0, dt);

      const pace = speed + Math.abs(spin) * 0.35;
      const g = gait(pace, REACH);
      phase += (pace * dt) / 1000 / g.cycle;
      const w = ease(pace, 0.1, 2) * (1 - fly) * (1 - d);
      const twice = Math.cos(phase * 4 * Math.PI);
      const once = Math.sin(phase * 2 * Math.PI);
      const breathe = Math.sin(t * (2.1 + 5 * spent) + seed);
      const lean = -0.20 * run - 0.16 * crouch + 0.34 * crow + 0.10 * fan + 0.42 * fly - 0.14 * spent;

      body.position.set(home.x + 0.10 * run, home.y + 0.05 * w * twice + 0.012 * breathe - 0.24 * crouch - 0.10 * run - 0.20 * spent + 0.05 * crow + sink * 0.8 - 0.62 * d, home.z + 0.05 * w * once);
      body.rotation.set(0.05 * w * once + h * 0.2 + d * 1.35, 0, lean + 0.03 * w * twice, 'YXZ');
      body.updateMatrix();

      // The famous bob: the head waits, then catches up.
      const bob = ((phase * 2) % 1 + 1) % 1;
      const lag = (bob < 0.6 ? 0.5 - bob / 0.6 : ease(bob, 0.6, 1) - 0.5) * 0.36 * w * (1 - run);
      const look = Math.sin(t * 0.7 + seed) > 0.6 ? 0.5 : Math.sin(t * 0.53 + seed) > 0.7 ? -0.55 : 0;
      head.userData.look = follow((head.userData.look as number) ?? 0, w > 0.4 || crouch + fan + fly + spent > 0.3 ? 0 : look, dt, 45); // birds look round in jerks
      const peck = run * Math.max(0, Math.sin(t * 21)) ** 2;
      neck.rotation.set(h * 0.25, 0.4 * (head.userData.look as number) + clamp(spin * 0.05, -0.3, 0.3), -lean * 0.8 - lag - 0.62 * run - 0.42 * peck - 0.30 * crouch + 0.22 * crow - 0.10 * fan - 0.62 * spent - 0.30 * fly - 0.4 * d);
      head.rotation.set(0, 0.6 * (head.userData.look as number), lag + 0.52 * run + 0.26 * peck + 0.32 * crouch + 0.30 * crow + 0.46 * spent + 0.06 * fly - h * 0.3 + 0.05 * spent * breathe);
      jaw.rotation.z = -0.08 - 0.62 * crow * (0.7 + 0.3 * Math.sin(t * 24)) - 0.30 * spent * (1 + 0.3 * breathe) - 0.30 * peck - clamp(Math.abs(h), 0, 0.3) - 0.3 * d;
      const shut = Math.max(blink(s.time, seed), d, 0.42 * spent, 0.3 * run);
      lidL.rotation.set(0, 0, -1.3 * shut);
      lidR.rotation.set(0, 0, -1.3 * shut);

      // A peacock at heart: up goes the tail, and out.
      const side = swish.update(clamp(-spin * 0.09, -0.6, 0.6) + 0.10 * w * once, dt);
      const side2 = swish2.update(clamp(-spin * 0.10, -0.6, 0.6) + 0.10 * w * once, dt);
      const shiver = fan * 0.05 * Math.sin(t * 47);
      tail.rotation.set(shiver, -side * (1 - 0.6 * fan), -0.92 * fan + 0.12 * run - 0.20 * crouch - 0.30 * crow + 0.16 * spent + 0.26 * fly * (0.4 + 0.6 * Math.sin(t * 9)) - 0.05 * w * twice);
      tail2.rotation.set(0, -side2 * (1 - 0.6 * fan), -0.22 * fan + 0.10 * Math.sin(t * 1.3 + seed) * 0.5 + 0.10 * fly * Math.sin(t * 9 - 1));
      tail.scale.set(1 - 0.12 * fan, 1, 1 + 2.4 * fan + 0.9 * fly);

      const flap = Math.sin(t * 27);
      const open = clamp(fly + crow * 0.85 + fan * 0.28 + spent * 0.32 + run * 0.12 + d * 0.5 + Math.max(0, h) * 0.2);
      for (const [wing, z] of [[wingL, 1], [wingR, -1]] as const) {
        // Off its flank, round to the side, then level, then beating.
        const beat = fly * (0.25 + 0.95 * flap) + crow * (0.5 + 0.55 * Math.sin(t * 24)) + fan * -0.15 - spent * 0.45 + run * 0.10 * Math.sin(t * 30);
        q.setFromAxisAngle(X, z * (0.12 * open + beat));
        q1.setFromAxisAngle(Y, -z * 1.35 * ease(open));
        q.multiply(q1);
        q1.setFromAxisAngle(X, z * 1.35 * ease(open) * (1 - 0.6 * spent));
        wing.quaternion.copy(q.multiply(q1));
        wing.scale.setScalar(1 + 0.45 * Math.max(fly, crow * 0.7));
      }

      legs.forEach((leg, i) => {
        const z = i ? 1 : -1;
        const f = step(phase + i * 0.5, g.stance, REACH * w, (0.20 + 0.10 * run) * w);
        target.set(leg.home.x + Math.cos(dir) * f.along + 0.04, leg.home.y + f.lift, leg.home.z - Math.sin(dir) * f.along * 0.6 + z * 0.05 * crouch);
        const scrape = crouch * Math.max(0, Math.sin(t * 13)) * (i ? 1 : 0); // scratching the ground before it runs
        target.x -= scrape * 0.25;
        target.y += scrape * 0.12;
        let pitch = f.pitch * w;
        if (fly > 0.01) {
          target.lerp(V.set(body.position.x + 0.35 + 0.08 * Math.sin(t * 9 + i * 3), body.position.y - 0.62, leg.home.z), fly);
          pitch = pitch * (1 - fly) + 0.5 * fly;
        }
        if (d > 0) target.lerp(V.set(body.position.x + 0.1, body.position.y + 0.25 + i * 0.2, z * 0.3 - 0.9), d);
        leg.reach(body.position, body.quaternion, target, pitch, 0);
      });
    },
  };
}
const V = new THREE.Vector3();
