import * as THREE from "three";
import { seeded } from "./scenery";

const CHUNKS = 120, SPARKS = 260;
const GRAVITY = 62;

/** The bits that fly: chunks of a broken pawn, sparks, and puffs of dust. */
export function createDebris(stone: THREE.Material) {
  const random = seeded(9);
  const spread = () => random() - 0.5;

  const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, CHUNKS);
  chunks.frustumCulled = false;
  chunks.castShadow = true;
  const chunk = Array.from({ length: CHUNKS }, () => ({
    at: new THREE.Vector3(0, -999, 0), speed: new THREE.Vector3(), turn: new THREE.Euler(),
    spin: new THREE.Vector3(), size: new THREE.Vector3(),
  }));

  const spots = new Float32Array(SPARKS * 3).fill(-999), life = new Float32Array(SPARKS);
  const spark = Array.from({ length: SPARKS }, () => ({ speed: new THREE.Vector3(), fade: 1, fall: 1 }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute("life", new THREE.BufferAttribute(life, 1));
  const uniforms = { tint: { value: new THREE.Color("#fff") }, scale: { value: 1 } };
  const sparks = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float life; uniform float scale; varying float a; void main(){ a=life; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=scale*(.5+life)/-m.z; }",
    fragmentShader: "uniform vec3 tint; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(tint*(.8+a),smoothstep(.5,0.,r)*a); }",
  }));
  sparks.frustumCulled = false;

  let nextChunk = 0, nextSpark = 0, busy = true;
  const matrix = new THREE.Matrix4(), turned = new THREE.Quaternion();

  const throwSparks = (count: number, from: THREE.Vector3, out: number, up: number, fall: number, fade: number) => {
    busy = true;
    for (let i = 0; i < count; i++) {
      const n = nextSpark++ % SPARKS, way = random() * Math.PI * 2, far = 0.4 + random() * 0.6;
      const { speed } = spark[n]!;
      speed.set(Math.cos(way) * out * far, up * random(), Math.sin(way) * out * far);
      Object.assign(spark[n]!, { fade: fade * (0.7 + random() * 0.6), fall });
      spots.set([from.x + Math.cos(way) * 3.5, from.y + 0.6, from.z + Math.sin(way) * 3.5], n * 3);
      life[n] = 1;
    }
  };

  return {
    objects: [chunks, sparks] as THREE.Object3D[],
    uniforms,
    /** Breaks a pawn standing at `from`, struck from the direction of `push`. */
    shatter(from: THREE.Vector3, push: THREE.Vector3) {
      busy = true;
      for (let i = 0; i < 40; i++) {
        const piece = chunk[nextChunk++ % CHUNKS]!;
        const size = 0.6 + random() ** 2 * 2;
        piece.at.copy(from).add(new THREE.Vector3(spread() * 5, 1 + random() * 12, spread() * 5));
        piece.speed.set(spread() * 34, 12 + random() * 30, spread() * 34).addScaledVector(push, 14 + random() * 20);
        piece.spin.set(spread() * 16, spread() * 16, spread() * 16);
        piece.size.set(size, size * (0.5 + random() * 0.5), size * (0.6 + random() * 0.6));
      }
      throwSparks(70, from, 42, 46, 0.6, 1.1);
    },
    /** Dust pushed out from under a piece as it lands. */
    puff(from: THREE.Vector3, weight: number) {
      throwSparks(Math.round(8 + weight * 26), from, 8 + weight * 20, 3 + weight * 6, 0.06, 1.8);
    },
    /** Sparks rising from the whole board. */
    celebrate(from: THREE.Vector3) {
      throwSparks(24, from, 14, 55, 0.35, 0.6);
    },
    /** Returns whether anything is still flying. */
    step(dt: number) {
      if (!busy) return false;
      busy = false;
      chunk.forEach(({ at, speed, turn, spin, size }, i) => {
        if (at.y > -160) {
          busy = true;
          speed.y -= GRAVITY * dt;
          at.addScaledVector(speed, dt);
          turn.set(turn.x + spin.x * dt, turn.y + spin.y * dt, turn.z + spin.z * dt);
        }
        chunks.setMatrixAt(i, matrix.compose(at, turned.setFromEuler(turn), size));
      });
      spark.forEach(({ speed, fade, fall }, i) => {
        if (life[i]! <= 0) return;
        busy = true;
        life[i] = Math.max(0, life[i]! - dt * fade);
        speed.multiplyScalar(Math.exp(-dt * 1.6));
        speed.y -= GRAVITY * fall * dt;
        spots[i * 3]! += speed.x * dt;
        spots[i * 3 + 1]! += speed.y * dt;
        spots[i * 3 + 2]! += speed.z * dt;
      });
      chunks.instanceMatrix.needsUpdate = true;
      geometry.attributes.position!.needsUpdate = geometry.attributes.life!.needsUpdate = true;
      return busy;
    },
  };
}
