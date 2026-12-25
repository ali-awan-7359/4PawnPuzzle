import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import {
  COLS,
  getLegalMoves,
  INITIAL_PIECES,
  isPlayable,
  pawnsLeft,
  pieceAt,
  ROWS,
  sameSquare,
  type GameAction,
  type GameState,
  type Kind,
  type Piece,
  type Square,
} from "@/lib/puzzle";
import type { Sky } from "@/lib/settings";
import { createCamera } from "./camera";
import { carvings } from "./carve";
import { createDebris } from "./debris";
import { createGround } from "./ground";
import { listen } from "./pointer";
import { backdrop, clamp, ease, middleOf, mix, motes, paint, SQUARE, stars } from "./scenery";
import { sound } from "./sound";

const TALL: Record<Kind, number> = { pawn: 14, rook: 15.2, bishop: 19.6, knight: 19.4 };
const WEIGHT: Record<Kind, number> = { pawn: 0.25, rook: 0.55, bishop: 0.45, knight: 1 };
const CARRY_HEIGHT = 5;
const CAPTURE = "#ff7a5c";

/** Lets the page breathe between heavy steps. */
const pause = () => new Promise((done) => setTimeout(done));

interface Man {
  id: string;
  kind: Kind;
  white: boolean;
  mesh: THREE.Mesh;
  hull: THREE.Mesh;
  shadow: THREE.Mesh;
  square: Square;
  /** Which way it was set down. Nobody places them all quite straight. */
  facing: number;
  from: THREE.Vector3;
  begun: number;
  length: number;
  hop: number;
  landed: boolean;
  lift: number;
  refused: number;
  /** When a captured piece breaks, or null while it's in play. */
  breaks: number | null;
}

export interface Stage {
  update(state: GameState): void;
  /** Marks the square the keyboard is on. */
  focus(square: Square | null): void;
  recolour(sky: Sky): void;
  /** Keeps the board clear of the controls, in pixels. */
  setMargins(above: number, below: number): void;
  begin(): void;
  resetView(): void;
  dispose(): void;
}

interface Options {
  dispatch(action: GameAction): void;
  onViewMoved(moved: boolean): void;
  onLost(): void;
}

export async function createStage(canvas: HTMLCanvasElement, { dispatch, onViewMoved, onLost }: Options): Promise<Stage> {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#030407");
  scene.environmentIntensity = 0.75;
  const view = createCamera(calm);
  const { camera } = view;

  const { sky, sea, uniforms: air } = backdrop();
  const night = stars(), dust = motes(small ? 260 : 620);
  scene.add(sky, sea, night.points, dust.points);

  const glow = new THREE.HemisphereLight("#8fa4d8", "#888", 0.7);
  const moon = new THREE.DirectionalLight("#ffe6c4", 3.1);
  moon.position.set(-96, 78, -30);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 10, far: 260 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.25;
  // Shadows are only redrawn while something moves.
  moon.shadow.autoUpdate = false;
  const rim = new THREE.DirectionalLight("#fff", 2.4);
  rim.position.set(80, 24, -90);
  const flash = new THREE.PointLight(CAPTURE, 0, 90, 1.4);
  scene.add(glow, moon, rim, flash);

  const ground = createGround();
  scene.add(ground.group);
  await pause();

  /* ---------- Pieces ---------- */

  const ivory = new THREE.MeshPhysicalMaterial({ color: "#d8c6a6", roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.7 });
  const onyx = new THREE.MeshPhysicalMaterial({ color: "#0a0b0e", roughness: 0.18, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 });
  const shapes = new Map<Kind, THREE.BufferGeometry>();
  for (const kind of Object.keys(carvings) as Kind[]) {
    shapes.set(kind, carvings[kind]());
    await pause();
  }
  // Easier to hit than the piece itself.
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  // Where a piece meets the board, light can't get in.
  const contact = new THREE.MeshBasicMaterial({ color: "#000", transparent: true, depthWrite: false, opacity: 0.8,
    alphaMap: paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 30, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(0.45, "#777"); g.addColorStop(1, "#000"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) });
  const contactShape = new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2);

  const men: Man[] = INITIAL_PIECES.map(({ id, kind, color, row, col }, i) => {
    const mesh = new THREE.Mesh(shapes.get(kind), color === "w" ? ivory : onyx);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.copy(middleOf({ row, col }));
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.4, TALL[kind], 10).translate(0, TALL[kind] / 2, 0), unseen);
    mesh.add(hull);
    const shadow = new THREE.Mesh(contactShape, contact);
    scene.add(mesh, shadow);
    const facing = kind === "knight" ? 0.5 : Math.sin(i * 5.1) * (kind === "bishop" ? 0.4 : 0.2);
    return {
      id, kind, white: color === "w", mesh, hull, shadow, facing, square: { row, col }, from: mesh.position.clone(),
      begun: -99, length: 0.4, hop: 0, landed: true, lift: 0, refused: -99, breaks: null,
    };
  });
  const debris = createDebris(new THREE.MeshStandardMaterial({ color: "#23252c", emissive: CAPTURE, emissiveIntensity: 0.06, roughness: 0.3, flatShading: true }));
  scene.add(...debris.objects);

  /* ---------- Marks on the board ---------- */

  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const beamFade = paint(4, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#000"); g.addColorStop(1, "#bbb"); c.fillStyle = g; c.fillRect(0, 0, 4, 128); });
  const markPaint = (hex: string) => ({
    ring: new THREE.MeshBasicMaterial({ color: hex, ...additive }),
    beam: new THREE.MeshBasicMaterial({ color: hex, opacity: 0.5, side: THREE.DoubleSide, alphaMap: beamFade, ...additive }),
  });
  const movePaint = markPaint("#fff"), capturePaint = markPaint(CAPTURE);
  const ringShape = new THREE.RingGeometry(5.1, 6, 56).rotateX(-Math.PI / 2);
  const beamShape = new THREE.CylinderGeometry(5.6, 5.6, 9, 48, 1, true).translate(0, 4.5, 0);
  // One for the selected piece, and one for each square it could go to.
  const marks = Array.from({ length: 10 }, () => {
    const spot = new THREE.Group();
    const ring = new THREE.Mesh(ringShape), beam = new THREE.Mesh(beamShape);
    spot.add(ring, beam);
    spot.visible = false;
    scene.add(spot);
    return { spot, ring, beam, size: 0 };
  });

  const outline = (width: number) => paint(128, 128, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, 128, 128); c.strokeStyle = "#fff"; c.lineWidth = width; c.strokeRect(9, 9, 110, 110); });
  const tileShape = new THREE.PlaneGeometry(SQUARE, SQUARE).rotateX(-Math.PI / 2);
  const trail = new THREE.MeshBasicMaterial({ color: "#fff", opacity: 0.55, alphaMap: outline(3), ...additive });
  const focusPaint = new THREE.MeshBasicMaterial({ color: "#fff", alphaMap: outline(9), ...additive });
  const lastMarks = [0, 1].map(() => new THREE.Mesh(tileShape, trail));
  const focusMark = new THREE.Mesh(tileShape, focusPaint);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: CAPTURE, side: THREE.DoubleSide, ...additive }));
  for (const mesh of [...lastMarks, focusMark, shock]) {
    mesh.visible = false;
    scene.add(mesh);
  }

  /* ---------- Colour ---------- */

  const studio = new THREE.PMREMGenerator(renderer);
  let reflections: THREE.WebGLRenderTarget | undefined;
  function recolour({ deep, light, inner, accent }: Sky) {
    const low = new THREE.Color(light), warm = new THREE.Color(inner), dark = new THREE.Color(deep);
    air.deep.value.copy(dark);
    air.light.value.copy(low);
    ground.deep.color.copy(dark).multiplyScalar(1.25);
    glow.groundColor.copy(low).lerp(warm, 0.35);
    rim.color.copy(low).lerp(new THREE.Color("#fff"), 0.25);
    dust.uniforms.tint.value.copy(low);
    debris.uniforms.tint.value.set(accent);
    for (const material of [movePaint.ring, movePaint.beam, trail]) material.color.set(accent);
    // What polished stone sees: the lights all round, and a soft light overhead.
    const around = new THREE.Scene();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      uniforms: { low: { value: low }, warm: { value: warm } },
      vertexShader: "varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec3 v; uniform vec3 low,warm; void main(){ vec3 n=normalize(v); float a=atan(n.z,n.x); float wall=smoothstep(-.75,-.3,n.y)*smoothstep(.32,.0,n.y); vec3 c=mix(warm,low,smoothstep(-.6,0.,n.y))*wall*(1.1+.5*sin(a*23.)*sin(a*7.)); c+=vec3(1.,.93,.82)*4.*smoothstep(.93,.97,dot(n,normalize(vec3(-.6,.75,-.3)))); c+=vec3(.5,.6,.8)*1.4*smoothstep(.9,.96,dot(n,normalize(vec3(.7,.5,.5)))); gl_FragColor=vec4(c+.02,1.); }" }));
    around.add(shell);
    reflections?.dispose();
    reflections = studio.fromScene(around, 0.015);
    scene.environment = reflections.texture;
    shell.geometry.dispose();
    shell.material.dispose();
  }

  /* ---------- Picture ---------- */

  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const film = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.34, 0.7, 0.92);
  bloom.enabled = !small;
  film.addPass(new RenderPass(scene, camera));
  film.addPass(bloom);
  film.addPass(new OutputPass());
  let ratio = Math.min(devicePixelRatio || 1, 1.5);
  let margins = { above: 80, below: 90 };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    film.setPixelRatio(ratio);
    film.setSize(w, h);
    night.uniforms.scale.value = ratio;
    dust.uniforms.scale.value = (ratio * h) / 420;
    debris.uniforms.scale.value = ratio * h * 1.5;
    view.fit(w, h, margins.above, margins.below);
  }

  /** Trades sharpness for speed when the graphics card can't keep up. */
  function lowerQuality() {
    if (bloom.enabled) bloom.enabled = false;
    else if (ratio > 0.8) ratio = Math.max(0.8, ratio * 0.8);
    else return;
    resize();
  }

  /* ---------- The game ---------- */

  let state: GameState | null = null;
  let targets: Square[] = [];
  let focused: Square | null = null;
  let hovered: string | null = null;
  let time = 0, wonAt = Infinity, struck = -99, moved = false;
  const held = { man: null as Man | null, at: new THREE.Vector3(), grip: new THREE.Vector3(), height: 0, speed: new THREE.Vector3() };

  const manOf = (piece: Piece) => men.find((man) => man.id === piece.id);

  function send(man: Man, delay: number, length: number, hop: number) {
    man.from.copy(man.mesh.position);
    Object.assign(man, { begun: time + delay, length, hop, landed: false });
  }

  function update(next: GameState) {
    const before = state;
    state = next;
    const selected = next.pieces.find(({ id }) => id === next.selectedId);
    targets = selected ? getLegalMoves(next.pieces, selected) : [];

    if (selected && selected.id !== before?.selectedId) {
      if (targets.length) sound.lift();
      else {
        manOf(selected)!.refused = time;
        sound.blocked();
      }
    }

    // A reset sends everyone home at once, one after another.
    const changes = men.filter((man) => {
      const piece = next.pieces.find(({ id }) => id === man.id);
      return piece ? man.breaks !== null || !sameSquare(man.square, piece) : man.breaks === null;
    });
    changes.forEach((man, i) => {
      const piece = next.pieces.find(({ id }) => id === man.id);
      const delay = changes.length > 2 ? i * 0.05 : 0;
      if (!piece) {
        man.breaks = time + 0.5;
        return;
      }
      man.square = { row: piece.row, col: piece.col };
      if (man.breaks !== null) {
        // Back from the dead: drops in from above.
        man.breaks = null;
        man.mesh.position.copy(middleOf(man.square)).setY(60);
        send(man, delay, 0.5, 0);
        return;
      }
      const carried = Math.hypot(man.mesh.position.x - middleOf(man.square).x, man.mesh.position.z - middleOf(man.square).z) < SQUARE / 2;
      if (carried) send(man, 0, 0.14, 0);
      else if (man.kind === "knight") send(man, delay, 0.55, 17);
      else send(man, delay, 0.4, 5);
    });

    const won = pawnsLeft(next.pieces) === 0;
    if (won && wonAt === Infinity) wonAt = time + 0.9;
    if (!won) {
      wonAt = Infinity;
      view.celebrate(false);
    }
  }

  function land(man: Man) {
    man.landed = true;
    const weight = WEIGHT[man.kind];
    const fell = clamp(man.from.y / 40 + man.hop / 17, 0.25, 1);
    ground.press(man.square, (9 + weight * 34) * fell);
    debris.puff(man.mesh.position, weight * fell);
    view.jolt(weight * fell * 0.5);
    sound.land(weight * fell);
  }

  function shatter(man: Man) {
    man.mesh.visible = false;
    const push = new THREE.Vector3(0, 0, -1);
    debris.shatter(man.mesh.position, push);
    struck = time;
    flash.position.copy(man.mesh.position).setY(10);
    shock.position.copy(man.mesh.position).setY(0.5);
    view.jolt(1);
    sound.shatter();
  }

  function moveMen(dt: number) {
    const follow = (rate: number) => (calm ? 1 : 1 - Math.exp(-dt * rate));
    for (const man of men) {
      const { mesh, shadow } = man;
      if (man.breaks !== null) {
        if (mesh.visible && time >= man.breaks) shatter(man);
        shadow.visible = mesh.visible;
        if (!mesh.visible) continue;
      }
      mesh.visible = shadow.visible = true;
      const floor = ground.heightOf(man.square);

      if (held.man === man) {
        // Leans into the way it's being swung.
        const { x, z } = mesh.position;
        mesh.position.x = mix(x, held.at.x, follow(22));
        mesh.position.z = mix(z, held.at.z, follow(22));
        mesh.position.y = mix(mesh.position.y, CARRY_HEIGHT, follow(14));
        if (dt) held.speed.set((mesh.position.x - x) / dt, 0, (mesh.position.z - z) / dt);
        mesh.rotation.z = mix(mesh.rotation.z, clamp(-held.speed.x * 0.005, -0.4, 0.4), follow(10));
        mesh.rotation.x = mix(mesh.rotation.x, clamp(held.speed.z * 0.005, -0.4, 0.4), follow(10));
        shadow.position.set(mesh.position.x, floor + 0.05, mesh.position.z);
        shadow.visible = squareUnder(mesh.position) !== null;
        shadow.scale.setScalar(0.65);
        continue;
      }

      const t = calm ? 1 : clamp((time - man.begun) / man.length);
      const home = middleOf(man.square);
      const along = ease(t);
      mesh.position.lerpVectors(man.from, home, along);
      const falling = man.from.y > 20 ? 1 - t * t : 1 - along;
      const lifted = t === 1 && man.white && state?.selectedId === man.id;
      const nudged = t === 1 && man.white && hovered === man.id;
      man.lift = mix(man.lift, lifted ? 2.6 + (calm ? 0 : Math.sin(time * 3) * 0.35) : nudged ? 0.9 : 0, follow(12));
      mesh.position.y = Math.max(0, man.from.y) * falling + floor * along + Math.sin(t * Math.PI) * man.hop + (t < 1 ? 0 : man.lift);

      const since = time - man.refused;
      const no = !calm && since < 0.4 ? Math.sin(since * 48) * (1 - since / 0.4) : 0;
      mesh.position.x += no * 0.7;
      const pitch = man.hop > 10 && t < 1 ? -Math.sin(t * Math.PI * 2) * 0.3 : 0;
      mesh.rotation.set(mix(mesh.rotation.x, pitch, follow(16)), man.facing, mix(mesh.rotation.z, 0, follow(12)));
      shadow.position.set(mesh.position.x, floor + 0.05, mesh.position.z);
      shadow.scale.setScalar(clamp(1 - (mesh.position.y - floor) * 0.05, 0.01, 1));

      if (t === 1 && !man.landed) land(man);
    }
  }

  function moveMarks(dt: number) {
    const selected = state?.pieces.find(({ id }) => id === state?.selectedId);
    const under = held.man && squareUnder(held.man.mesh.position);
    marks.forEach((mark, i) => {
      const square = i ? targets[i - 1] : selected;
      mark.spot.visible = Boolean(square);
      if (!square || !state) {
        mark.size = 0;
        return;
      }
      const capture = i > 0 && pieceAt(state.pieces, square);
      const look = capture ? capturePaint : movePaint;
      mark.ring.material = look.ring;
      mark.beam.material = look.beam;
      const hot = i > 0 && under !== null && sameSquare(under, square);
      const wanted = hot ? 1.22 : i ? 1 + (calm ? 0 : Math.sin(time * 4 + i) * 0.04) : 0.86;
      mark.size = calm ? wanted : mix(mark.size, wanted, 1 - Math.exp(-dt * 14));
      mark.spot.scale.set(mark.size, mark.size * (hot ? 1.8 : 1), mark.size);
      mark.spot.position.copy(middleOf(square)).setY(ground.heightOf(square) + 0.12);
    });
    lastMarks.forEach((mark, i) => {
      const square = state?.lastMove?.[i ? "to" : "from"];
      mark.visible = Boolean(square);
      if (square) mark.position.copy(middleOf(square)).setY(ground.heightOf(square) + 0.08);
    });
    focusMark.visible = focused !== null;
    if (focused) focusMark.position.copy(middleOf(focused)).setY(ground.heightOf(focused) + 0.15);

    const since = time - struck;
    flash.intensity = Math.max(0, 1 - since / 0.5) ** 2 * 2600;
    shock.visible = !calm && since < 0.7;
    shock.scale.setScalar(4 + (since / 0.7) ** 0.5 * 34);
    shock.material.opacity = Math.max(0, 1 - since / 0.7);
  }

  /* ---------- Input ---------- */

  const caster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const hit = new THREE.Vector3();

  function aim(x: number, y: number) {
    const box = canvas.getBoundingClientRect();
    caster.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), camera);
  }

  function squareUnder({ x, z }: THREE.Vector3): Square | null {
    const square = { row: Math.floor(z / SQUARE + ROWS / 2), col: Math.floor(x / SQUARE + COLS / 2) };
    return isPlayable(square) ? square : null;
  }

  function pieceUnder(x: number, y: number) {
    aim(x, y);
    const [found] = caster.intersectObjects(men.filter((man) => man.breaks === null).map((man) => man.hull), false);
    const man = found && men.find(({ hull }) => hull === found.object);
    return man && found ? { man, point: found.point } : null;
  }

  function squareAt(x: number, y: number) {
    aim(x, y);
    floorPlane.constant = 0;
    return caster.ray.intersectPlane(floorPlane, hit) ? squareUnder(hit) : null;
  }

  const controls = new AbortController();
  let playing = false;
  const showMoved = () => {
    if (moved === view.moved()) return;
    moved = view.moved();
    onViewMoved(moved);
  };

  listen(canvas, {
    grab(x, y) {
      const man = playing ? pieceUnder(x, y)?.man : null;
      return (man?.white && state?.pieces.find(({ id }) => id === man.id)) || null;
    },
    hover(x, y) {
      view.mouse.x = (x / innerWidth) * 2 - 1;
      view.mouse.y = (y / innerHeight) * 2 - 1;
      if (!playing) return;
      const man = pieceUnder(x, y)?.man;
      const square = man?.square ?? squareAt(x, y);
      const target = square && targets.some((to) => sameSquare(to, square));
      hovered = man?.white ? man.id : null;
      canvas.style.cursor = target ? "pointer" : hovered ? "grab" : "";
    },
    leave() {
      hovered = null;
    },
    tap(x, y) {
      if (!playing) return;
      const square = pieceUnder(x, y)?.man.square ?? squareAt(x, y);
      dispatch(square ? { type: "tap", square } : { type: "deselect" });
    },
    dragStart(piece, x, y) {
      const found = pieceUnder(x, y);
      const man = manOf(piece);
      if (!man) return;
      held.man = man;
      // Hold it by the point that was grabbed, so it doesn't jump.
      const grip = found?.man === man ? found.point : man.mesh.position;
      held.grip.copy(grip).sub(man.mesh.position);
      held.height = grip.y;
      held.at.copy(man.mesh.position);
      canvas.style.cursor = "grabbing";
      dispatch({ type: "select", id: piece.id });
    },
    dragMove(x, y) {
      if (!held.man) return;
      aim(x, y);
      floorPlane.constant = -held.height;
      if (!caster.ray.intersectPlane(floorPlane, hit)) return;
      held.at.copy(hit).sub(held.grip);
      held.at.x = clamp(held.at.x, -SQUARE * 2.6, SQUARE * 2.6);
      held.at.z = clamp(held.at.z, -SQUARE * 3.6, SQUARE * 3.6);
      // Legal squares pull a little.
      const square = squareUnder(held.at);
      if (square && targets.some((to) => sameSquare(to, square))) {
        const middle = middleOf(square);
        held.at.x = mix(held.at.x, middle.x, 0.55);
        held.at.z = mix(held.at.z, middle.z, 0.55);
      }
    },
    dragEnd(dropped) {
      const { man } = held;
      if (!man) return;
      held.man = null;
      canvas.style.cursor = "";
      const square = dropped ? squareUnder(held.at) : null;
      // Heads home, unless the game says it has moved.
      send(man, 0, 0.3, 0);
      dispatch({ type: "drop", square });
    },
    turn(dx, dy) {
      if (!playing) return;
      view.turn(dx, dy);
      showMoved();
    },
    zoom(factor) {
      if (!playing) return;
      view.zoom(factor);
      showMoved();
    },
  }, controls.signal);

  canvas.addEventListener("webglcontextlost", onLost, { signal: controls.signal });
  const observer = new ResizeObserver(resize);

  /* ---------- Every frame ---------- */

  let last = 0, spent = 0, frames = 0, slow = 0;
  let shadowsDrawn = false;
  function draw(stamp: number) {
    const gap = stamp - last;
    last = stamp;
    // Look at a second at a time: a struggling graphics card drops frames in bunches.
    if (gap < 400) {
      spent += gap;
      frames++;
    }
    if (spent > 1000) {
      // Two slow seconds in a row, so one hiccup doesn't count.
      slow = (1000 * frames) / spent < (bloom.enabled ? 50 : 35) ? slow + 1 : 0;
      if (slow > 1) {
        lowerQuality();
        slow = 0;
      }
      spent = frames = 0;
    }
    const dt = Math.min(gap / 1000, 0.05);
    time += dt;

    if (!calm) air.time.value = dust.uniforms.time.value = time;
    const cheer = time > wonAt;
    if (cheer) {
      view.celebrate(true);
      if (wonAt !== -Infinity) {
        sound.win();
        wonAt = -Infinity;
      }
      if (!calm && Math.random() < dt * 5) {
        const man = men[Math.floor(Math.random() * men.length)]!;
        if (man.breaks === null) {
          debris.celebrate(man.mesh.position);
          ground.press(man.square, 16);
        }
      }
    }
    air.power.value = mix(air.power.value, cheer ? 2 : playing ? 0.85 : 1.15, calm ? 1 : 1 - Math.exp(-dt * 1.5));

    const rippling = ground.step(dt, time, calm);
    moveMen(dt);
    moveMarks(dt);
    const flying = debris.step(dt);
    const walking = held.man !== null || men.some((man) => man.lift > 0.01 || time < man.begun + man.length + 0.5);
    if (rippling || flying || walking || calm || !shadowsDrawn) {
      moon.shadow.needsUpdate = true;
      shadowsDrawn = true;
    }
    const play = view.step(dt, time);
    // Higher at first, or it glares off the stone beside the knight.
    rim.position.y = mix(75, 24, play);
    sky.position.copy(camera.position);
    film.render(dt);
  }

  const stage: Stage = {
    update,
    focus(square) {
      focused = square;
    },
    recolour,
    setMargins(above, below) {
      margins = { above, below };
      resize();
    },
    begin() {
      playing = true;
      view.begin();
    },
    resetView() {
      view.home();
      showMoved();
    },
    dispose() {
      controls.abort();
      observer.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };

  await renderer.compileAsync(scene, camera);
  observer.observe(canvas);
  resize();
  renderer.setAnimationLoop(draw);
  return stage;
}
