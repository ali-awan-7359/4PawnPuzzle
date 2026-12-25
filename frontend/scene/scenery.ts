import * as THREE from "three";
import { COLS, ROWS, type Square } from "@/lib/puzzle";

/* Sky, stone and dust. Adapted from the 4 Pawn scene on ali-awan.vercel.app. */

/** The side of one square, in scene units. */
export const SQUARE = 16;

export const middleOf = ({ row, col }: Square) =>
  new THREE.Vector3((col - (COLS - 1) / 2) * SQUARE, 0, (row - (ROWS - 1) / 2) * SQUARE);

export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);

const colour = (hex: string) => new THREE.Color(hex);

/** Random numbers that come out the same on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A texture drawn with the 2D canvas. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const NOISE = /* glsl */ `
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
  float fbm(vec2 p,int n){ float a=.5,s=0.; for(int i=0;i<n;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s; }`;

/** Northern lights along the horizon, and a sea of cloud far below the board. */
export function backdrop() {
  const uniforms = { deep: { value: colour("#000") }, light: { value: colour("#000") }, time: { value: 0 }, power: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: "varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 v; uniform vec3 deep,light; uniform float time,power; ${NOISE}
      void main(){
        vec3 d=normalize(v); vec2 way=normalize(d.xz+1e-5); float up=d.y;
        vec3 c=mix(deep*.55+vec3(.01,.014,.03),vec3(.004,.006,.014),smoothstep(-.02,.5,up));
        for(int i=0;i<3;i++){
          float n=float(i);
          float line=.05+.10*n+.10*(noise(way*(1.6+n*.7)+n*9.+time*.012)-.5)+.03*(noise(way*7.+n*5.-time*.03)-.5);
          float rise=up-line;
          float folds=noise(way*(26.+n*9.)+vec2(time*.05,n*3.)), fine=noise(way*(95.+n*20.)-time*.08);
          float veil=smoothstep(0.,.018,rise)*exp(-max(rise,0.)*(7.5-n*1.2))*(.25+.75*folds)*(.65+.35*fine);
          veil*=smoothstep(.25,.7,noise(way*1.7+n*4.+time*.01));
          c+=mix(light,mix(light,vec3(.45,.35,.95),.55),smoothstep(.05,.4,rise))*veil*(1.15-.25*n);
        }
        gl_FragColor=vec4(c*power,1.);
      }`,
  }));
  // Drawn after the board, so nothing is spent on the parts it hides.
  sky.renderOrder = 1;
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1480, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    depthWrite: false, uniforms,
    vertexShader: "varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `varying vec3 w; uniform vec3 deep,light; uniform float time,power; ${NOISE}
      void main(){
        vec2 p=w.xz*.0085+vec2(time*.006,-time*.004);
        vec2 bend=vec2(fbm(p+3.,3),fbm(p+11.,3));
        float a=fbm(p+bend*1.5,5), lit=a-fbm(p+bend*1.5+vec2(-.09,-.05),4);
        float far=smoothstep(200.,1200.,length(w.xz-cameraPosition.xz));
        vec3 c=mix(deep*.10,deep*.75+light*.16,smoothstep(.28,.78,a));
        c+=light*max(lit,0.)*1.9+vec3(.9,.95,1.)*max(lit,0.)*.35;
        c=mix(c,deep*.55+vec3(.01,.014,.03),far);
        gl_FragColor=vec4(c*power,1.);
      }`,
  }));
  sea.position.y = -84;
  sea.renderOrder = 2;
  return { sky, sea, uniforms };
}

export function stars() {
  const random = seeded(77);
  const spots: number[] = [], sizes: number[] = [];
  for (let i = 0; i < 1800; i++) {
    const a = random() * Math.PI * 2, up = 0.02 + random() * 0.98, flat = Math.sqrt(1 - up * up);
    spots.push(Math.cos(a) * flat * 1400, up * 1400, Math.sin(a) * flat * 1400);
    sizes.push(0.6 + random() ** 6 * 2.6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geometry.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
  const uniforms = { scale: { value: 1 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: "attribute float size; uniform float scale; varying float a; void main(){ a=clamp(size,.3,1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(1.+size*1.3)*scale; }",
    fragmentShader: "varying float a; void main(){ gl_FragColor=vec4(vec3(.86,.93,1.)*a,smoothstep(.5,.1,length(gl_PointCoord-.5))*a); }" }));
  points.frustumCulled = false;
  return { points, uniforms };
}

/** Dust drifting up past the board. */
export function motes(count: number) {
  const random = seeded(12);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, random), 3));
  const uniforms = { time: { value: 0 }, scale: { value: 1 }, tint: { value: colour("#fff") } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float time,scale; varying float a; void main(){
      vec3 p=position; float y=fract(p.y+time*(.008+.012*p.x)); vec3 q=vec3((p.x-.5)*170.+sin(time*.3+p.z*40.)*3.,mix(-50.,70.,y),(p.z-.5)*190.+cos(time*.24+p.x*40.)*3.);
      vec4 m=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(scale*110.*(.4+p.x)/-m.z,scale*7.);
      a=smoothstep(0.,.15,y)*smoothstep(1.,.7,y)*smoothstep(2.,9.,-m.z)*(.5+.5*sin(time*.8+p.x*90.)); }`,
    fragmentShader: "uniform vec3 tint; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(tint,smoothstep(.5,0.,r)*a*.55); }" }));
  points.frustumCulled = false;
  return { points, uniforms };
}

/** Pale stone with darker veins, tinted by whatever uses it. */
export const veins = () => paint(512, 512, (c) => {
  const random = seeded(31);
  c.fillStyle = "#fff"; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) { const r = 20 + random() * 90, x = random() * 512, y = random() * 512; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(120,120,125,${random() * 0.09})`); g.addColorStop(1, "rgba(120,120,125,0)"); c.fillStyle = g; c.fillRect(0, 0, 512, 512); }
  for (let i = 0; i < 26; i++) {
    let x = random() * 512, y = random() * 512, a = 0.7 + (random() - 0.5) * 0.9;
    c.strokeStyle = `rgba(70,72,80,${0.1 + random() * 0.24})`; c.lineWidth = 0.6 + random() ** 3 * 3.4;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 26; k++) { a += (random() - 0.5) * 0.6; x += Math.cos(a) * 13; y += Math.sin(a) * 13; c.lineTo(x, y); }
    c.stroke();
  }
});

/** The torn rock a square still hangs on to. */
export function root(square: Square) {
  const g = new THREE.BoxGeometry(SQUARE, 1, SQUARE, 7, 7, 7);
  const p = g.attributes.position;
  const { x: cx, z: cz } = middleOf(square);
  const long = 15 + 13 * Math.abs(Math.sin((square.row * COLS + square.col) * 2.7));
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i);
    const x = p.getX(i) + cx, z = p.getZ(i) + cz;
    const rough = Math.sin(x * 0.83 + z * 0.41) * Math.cos(z * 0.77 - x * 0.29 + down * 5) + 0.6 * Math.sin(x * 2.1 + down * 9) * Math.cos(z * 1.9);
    const taper = 1 - down ** 1.6 * 0.72 + rough * 0.09 * down;
    p.setXYZ(i, p.getX(i) * taper + rough * down, -4.2 - down * long - rough * 2.4 * down, p.getZ(i) * taper + rough * down);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
