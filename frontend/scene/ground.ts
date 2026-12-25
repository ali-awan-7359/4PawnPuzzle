import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLS, isPlayable, ROWS, sameSquare, SQUARES, type Square } from "@/lib/puzzle";
import { middleOf, root, seeded, SQUARE, veins } from "./scenery";

/** The floating squares. Each hangs on a spring, so a landing ripples outward. */
export function createGround() {
  const stone = veins();
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  const pale = new THREE.MeshPhysicalMaterial({ color: "#b9aa8e", map: stone, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const deep = new THREE.MeshPhysicalMaterial({ color: "#222233", map: stone, roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.14 });
  const rock = new THREE.MeshStandardMaterial({ color: "#3a3c42", roughness: 0.95, flatShading: true });
  const group = new THREE.Group();

  const tiles = SQUARES.map((square, i) => {
    const top = new RoundedBoxGeometry(SQUARE - 0.16, 4.6, SQUARE - 0.16, 3, 0.35);
    // Each square is cut from a different part of the stone.
    const uv = top.attributes.uv!;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.6 + i * 0.37, uv.getY(k) * 0.6 + i * 0.61);
    top.translate(0, -2.3, 0);
    const tile = new THREE.Group();
    tile.position.copy(middleOf(square));
    for (const mesh of [
      new THREE.Mesh(top, (square.row + square.col) % 2 ? deep : pale),
      new THREE.Mesh(root(square), rock),
    ]) {
      mesh.castShadow = mesh.receiveShadow = true;
      tile.add(mesh);
    }
    group.add(tile);
    return { square, tile, y: 0, speed: 0, pushes: [] as { wait: number; speed: number }[] };
  });

  // What's left of the missing squares, still turning over in the dark.
  const random = seeded(5);
  const missing = Array.from({ length: ROWS * COLS }, (_, i) => ({ row: Math.floor(i / COLS), col: i % COLS }))
    .filter((square) => !isPlayable(square))
    .flatMap((square) => Array.from({ length: 5 }, () => square));
  const shards = missing.map((square, n) => {
    const shape = new THREE.DodecahedronGeometry(1.2 + random() ** 2 * 3.6, 0);
    shape.scale(1, 0.45 + random() * 0.4, 0.7 + random() * 0.5);
    const mesh = new THREE.Mesh(shape, n % 5 < 2 ? rock : n % 2 ? pale : deep);
    mesh.position.copy(middleOf(square)).add(new THREE.Vector3((random() - 0.5) * 13, -9 - random() * 30, (random() - 0.5) * 13));
    group.add(mesh);
    return { mesh, y: mesh.position.y, spin: (random() - 0.5) * 0.3, at: random() * 6 };
  });

  return {
    group,
    deep,
    heightOf: (square: Square) => tiles.find((tile) => sameSquare(tile.square, square))?.y ?? 0,
    /** Pushes a square down, and its neighbours a moment later. */
    press(square: Square, force: number) {
      const from = middleOf(square);
      for (const { tile, pushes } of tiles) {
        const far = Math.hypot(tile.position.x - from.x, tile.position.z - from.z) / SQUARE;
        pushes.push({ wait: far * 0.07, speed: -force / (1 + far * far * 0.9) });
      }
    },
    /** Returns whether any square is still moving. */
    step(dt: number, time: number, calm: boolean) {
      if (calm) return false;
      let moving = false;
      for (const tile of tiles) {
        tile.pushes = tile.pushes.filter((push) => {
          push.wait -= dt;
          if (push.wait > 0) return true;
          tile.speed += push.speed;
          return false;
        });
        tile.speed += (-tile.y * 190 - tile.speed * 9) * dt;
        tile.y += tile.speed * dt;
        tile.tile.position.y = tile.y;
        moving ||= tile.pushes.length > 0 || Math.abs(tile.y) + Math.abs(tile.speed) > 0.02;
      }
      for (const { mesh, y, spin, at } of shards) {
        mesh.position.y = y + Math.sin(time * 0.4 + at) * 1.4;
        mesh.rotation.set(at + time * spin * 0.6, at + time * spin, at);
      }
      return moving;
    },
  };
}
