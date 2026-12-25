import * as THREE from "three";
import { clamp, ease, mix } from "./scenery";

const PLAY_FOV = 32;
const HOME = { turn: 0, tilt: 0.98, zoom: 1 };
const INTRO_LENGTH = 3;

/** Circles the board. Starts low behind the knight, then climbs to play. */
export function createCamera(calm: boolean) {
  const camera = new THREE.PerspectiveCamera(PLAY_FOV, 1, 2, 3000);
  const goal = { ...HOME }, now = { ...HOME };
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const introEye = new THREE.Vector3(), introLook = new THREE.Vector3();
  const mouse = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  let far = 0, middle = 0, wide = 1;
  // Where it stands now, which glides when the controls change height.
  let farNow = 0, middleNow = 0;
  let begun = false, travelled = 0, shake = 0, victory = false;

  /** Finds where to stand so the whole board fits between the controls. */
  function fit(w: number, h: number, above: number, below: number) {
    wide = w / h;
    const probe = new THREE.PerspectiveCamera(PLAY_FOV, wide, 0.5, 3000);
    const corners = [-32, 32].flatMap((x) => [new THREE.Vector3(x, 14, -42), new THREE.Vector3(x, 0, 49)]);
    const ceiling = 1 - (2 * above) / h, floor = -1 + (2 * below) / h;
    far = 150;
    middle = 0;
    for (let i = 0; i < 40; i++) {
      probe.position.set(0, Math.sin(HOME.tilt) * far, middle + Math.cos(HOME.tilt) * far);
      probe.lookAt(0, 0, middle);
      probe.updateMatrixWorld();
      const seen = corners.map((corner) => corner.clone().project(probe));
      const top = Math.max(...seen.map((p) => p.y)), low = Math.min(...seen.map((p) => p.y));
      const side = Math.max(...seen.map((p) => p.x));
      middle -= ((top + low) / 2 - (ceiling + floor) / 2) * 22;
      far *= mix(1, Math.max((top - low) / (ceiling - floor), side / 0.93), 0.6);
    }
    farNow ||= far;
  }

  return {
    camera,
    mouse,
    fit,
    begin() {
      begun = true;
    },
    turn(dx: number, dy: number) {
      goal.turn -= dx * 0.006;
      goal.tilt = clamp(goal.tilt + dy * 0.005, 0.2, 1.5);
    },
    zoom(factor: number) {
      goal.zoom = clamp(goal.zoom * factor, 0.45, 1.5);
    },
    home() {
      Object.assign(goal, HOME);
      // Go back the short way round.
      now.turn = Math.atan2(Math.sin(now.turn), Math.cos(now.turn));
    },
    moved: () =>
      Math.abs(goal.turn) > 0.05 || Math.abs(goal.tilt - HOME.tilt) > 0.05 || Math.abs(goal.zoom - 1) > 0.05,
    jolt(amount: number) {
      if (!calm) shake = Math.max(shake, amount);
    },
    celebrate(on: boolean) {
      if (on === victory) return;
      victory = on;
      if (on) Object.assign(goal, { tilt: 0.5, zoom: 0.95 });
      else this.home();
    },
    step(dt: number, time: number) {
      const follow = (rate: number) => (calm ? 1 : 1 - Math.exp(-dt * rate));
      if (begun) travelled = calm ? 1 : Math.min(1, travelled + dt / INTRO_LENGTH);
      const play = ease(ease(travelled));
      if (victory && !calm) goal.turn += dt * 0.12;
      for (const key of ["turn", "tilt", "zoom"] as const) now[key] = mix(now[key], goal[key], follow(7));
      lean.x = mix(lean.x, calm ? 0 : mouse.x, follow(3));
      lean.y = mix(lean.y, calm ? 0 : mouse.y, follow(3));

      const turn = now.turn + lean.x * 0.05, tilt = clamp(now.tilt - lean.y * 0.03, 0.15, 1.52);
      farNow = mix(farNow, far, follow(5));
      middleNow = mix(middleNow, middle, follow(5));
      const out = farNow * now.zoom;
      // Turning swings about the middle of the board, however the controls push it off centre.
      look.set(Math.sin(turn) * middleNow, 0, Math.cos(turn) * middleNow);
      eye.set(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(Math.cos(tilt) * out).setY(Math.sin(tilt) * out).add(look);

      const tall = wide < 0.9;
      const drift = calm ? 0 : Math.sin(time * 0.16);
      if (tall) {
        introEye.set(-2 + drift * 4, 10, 86);
        introLook.set(20, 11, 36);
      } else {
        introEye.set(-9 + drift * 4 + lean.x * 3, 9 - lean.y * 2, 67);
        introLook.set(15 + lean.x * 2, 13, 22);
      }
      eye.lerpVectors(introEye, eye, play);
      look.lerpVectors(introLook, look, play);
      eye.y += Math.sin(play * Math.PI) * 14;

      shake = Math.max(0, shake - dt * 2.4);
      const jolt = shake * shake * 2.2;
      eye.x += Math.sin(time * 71) * jolt;
      eye.y += Math.sin(time * 83 + 1) * jolt;

      camera.position.copy(eye);
      camera.fov = mix(tall ? 52 : 46, PLAY_FOV, play);
      camera.aspect = wide;
      camera.updateProjectionMatrix();
      camera.lookAt(look);
      camera.updateMatrixWorld();
      return play;
    },
  };
}
