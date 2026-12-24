import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
  type Object3D,
  type Texture,
} from 'three';
import { CROWD_VERTEX } from './crowd';
import { fewer } from './fewer';
import { LAMPLIGHT, lit, MOON, type LightField } from './field';
import { clock } from './materials';
import type { Less } from './place';

// A drawn look for phones and slow computers: flat tones, strong colours and dark edges.
// All that stands still has its light painted on when the game loads, and is drawn in a few
// large pieces, so that it costs next to nothing to show.

const moon = new Vector3(...MOON).normalize();
const HAZE = new Color('#141d28').convertLinearToSRGB();
const vec = (v: { x: number; y: number; z: number }) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
/** Light as strong as fire is squeezed into what a screen can show. */
const SQUEEZE = 5;

/** Figures: three flat tones and a dark edge. For a crowd if given the picture of its joints. */
export function toonFigure(joints?: { value: Texture }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...lit, clock, tint: { value: new Color(0, 0, 0) }, ...(joints && { joints }) },
    defines: joints ? { CROWD: '' } : {},
    vertexColors: true,
    toneMapped: false,
    vertexShader: `
      #include <common>
      #ifdef CROWD
        ${CROWD_VERTEX}
      #else
        #include <skinning_pars_vertex>
      #endif
      attribute vec4 feel;
      uniform float clock;
      uniform vec3 tint;
      ${LAMPLIGHT}
      varying vec3 vColour, vUp, vAdded;
      void main() {
        #ifdef CROWD
          findPlace();
          vec3 at = inPlace(position);
          vUp = turned(normal);
          vec3 tinted = crowdTint;
        #else
          vec3 objectNormal = normal;
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          vec3 transformed = position;
          #include <skinning_vertex>
          vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vUp = normalize(mat3(modelMatrix) * objectNormal);
          vec3 tinted = tint;
        #endif
        vec3 lamp = lampLight(at, vUp);
        lamp = lamp / (lamp + ${SQUEEZE.toFixed(1)});
        vec3 own = pow(color, vec3(0.42)) * 1.12;
        float l = dot(own, vec3(0.3, 0.59, 0.11));
        own = max(mix(vec3(l), own, 1.35), 0.0);
        vColour = own * (vec3(0.8, 0.87, 1.0) * mix(0.6, 1.0, smoothstep(0.0, 26.0, at.y)) + lamp * 1.1);
        vAdded = own * feel.w * 1.2 + sqrt(tinted) * 0.75;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColour, vUp, vAdded;
      void main() {
        vec3 up = normalize(vUp);
        float sun = dot(up, ${vec(moon)});
        float tone = 0.5 + 0.27 * smoothstep(0.0, 0.07, sun) + 0.33 * smoothstep(0.6, 0.67, sun);
        // Turned nearly side on to the camera, which never turns itself.
        float edge = smoothstep(0.16, 0.34, dot(up, vec3(0.0, 0.7071, 0.7071)));
        gl_FragColor = vec4(vColour * tone * mix(0.28, 1.0, edge) + vAdded, 1.0);
      }`,
  });
}

const painted = new ShaderMaterial({
  toneMapped: false,
  vertexColors: true,
  vertexShader: `
    varying vec3 vColour;
    void main() {
      vec4 eye = modelViewMatrix * vec4(position, 1.0);
      vColour = mix(color, ${vec({ x: HAZE.r, y: HAZE.g, z: HAZE.b })}, smoothstep(900.0, 1900.0, -eye.z) * 0.8);
      gl_Position = projectionMatrix * eye;
    }`,
  fragmentShader: 'varying vec3 vColour;\nvoid main() { gl_FragColor = vec4(vColour, 1.0); }',
});

/** A pine as a child would cut it out: three cones on a stick. */
export function toonPine(tall: number, wide: number): BufferGeometry {
  const parts: [BufferGeometry, string][] = [
    [new CylinderGeometry(3, 5, tall * 0.25, 5, 1, true).translate(0, tall * 0.12, 0), '#4a3526'],
    ...[[0.16, 0.5, 1, '#20453f'], [0.42, 0.38, 0.76, '#29564a'], [0.66, 0.34, 0.5, '#336655']].map(([from, high, size, colour]): [BufferGeometry, string] => [
      new ConeGeometry(wide * (size as number), tall * (high as number), 7, 1, true).translate(0, tall * ((from as number) + (high as number) / 2), 0),
      colour as string,
    ]),
  ];
  return merged(parts.map(([shape, colour]) => {
    const c = new Color(colour);
    const count = shape.getAttribute('position').count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colours.set([c.r, c.g, c.b], i * 3);
    shape.setAttribute('color', new BufferAttribute(colours, 3));
    return shape;
  }));
}

function merged(shapes: BufferGeometry[]): BufferGeometry {
  const at: number[] = [], up: number[] = [], colour: number[] = [], index: number[] = [];
  for (const shape of shapes) {
    const from = at.length / 3;
    at.push(...shape.getAttribute('position').array);
    up.push(...shape.getAttribute('normal').array);
    colour.push(...shape.getAttribute('color').array);
    for (const i of shape.index!.array) index.push(i + from);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
  g.setIndex(index);
  return g;
}

/** Pieces this wide are drawn or left out as a whole. */
const PIECE = 480;
/** How small the bumps are that a drawn wall still shows, on the map. */
const BLUNT = 4.2;

interface Piece {
  at: number[];
  colour: number[];
  index: number[];
}

/** Everything that stands still, with its light painted on. What it replaces is hidden by `setOut`. */
export function toonScenery(ground: Object3D, field: LightField): Group {
  const pieces = new Map<string, Piece>();
  const blunt = new Map<BufferGeometry, BufferGeometry>();
  const [place, one, turn] = [new Matrix4(), new Matrix4(), new Matrix3()];
  const [p, n] = [new Vector3(), new Vector3()];
  const [own, shade, lamp] = [new Color(), new Color(), new Color()];
  ground.updateMatrixWorld(true);
  ground.traverse((thing) => {
    if (!replaced(thing)) return;
    const copies = thing instanceof InstancedMesh ? thing : null;
    const { less, full, count = 1 } = thing.userData as { less?: Less; full?: BufferGeometry; count?: number };
    if (less?.toon === null) return;
    const from = less?.toon ?? less?.shape ?? full ?? thing.geometry;
    let shape = blunt.get(from);
    if (!shape) blunt.set(from, (shape = less?.toon ?? fewer(from, less?.shape ? BLUNT : BLUNT * 0.6)));
    const [at, up, colour] = ['position', 'normal', 'color'].map((name) => shape!.getAttribute(name));
    const base = (thing.material as MeshStandardMaterial).color;
    const { index } = shape;
    for (let k = 0; k < count; k++) {
      place.copy(thing.matrixWorld);
      shade.set(1, 1, 1);
      if (copies) {
        copies.getMatrixAt(k, one);
        place.multiply(one);
        copies.getColorAt(k, shade);
      }
      turn.getNormalMatrix(place);
      const key = `${Math.floor(place.elements[12]! / PIECE)},${Math.floor(place.elements[14]! / PIECE)}`;
      let piece = pieces.get(key);
      if (!piece) pieces.set(key, (piece = { at: [], colour: [], index: [] }));
      const first = piece.at.length / 3;
      // One look at the moon serves a whole small thing, high enough to clear its own wall.
      const open = field.moonAt(place.elements[12]!, 40, place.elements[14]!);
      for (let i = 0; i < at!.count; i++) {
        p.fromBufferAttribute(at as BufferAttribute, i).applyMatrix4(place);
        n.fromBufferAttribute(up as BufferAttribute, i).applyMatrix3(turn).normalize();
        own.setRGB(colour!.getX(i), colour!.getY(i), colour!.getZ(i)).multiply(shade).multiply(base).convertLinearToSRGB();
        const grey = own.r * 0.3 + own.g * 0.59 + own.b * 0.11;
        const sun = Math.max(0, n.dot(moon)) * open;
        // Two tones of moonlight, over a little from the sky, darker at the foot.
        const light = (0.4 + 0.14 * n.y + (sun > 0.62 ? 0.42 : sun > 0.18 ? 0.24 : 0)) * (0.55 + 0.45 * Math.min(1, Math.max(0, p.y) / 18));
        field.lampAt(p.x, p.y, p.z, n.x, n.y, n.z, lamp);
        const paint = (c: number, l: number, tone: number) => Math.min(1, Math.max(0, (grey + (c - grey) * 1.3) * (light * tone + (l / (l + SQUEEZE)) * 1.3)));
        piece.at.push(p.x, p.y, p.z);
        piece.colour.push(paint(own.r, lamp.r, 0.86), paint(own.g, lamp.g, 0.96), paint(own.b, lamp.b, 1.16));
      }
      for (let i = 0; i < (index ?? at!).count; i++) piece.index.push((index ? index.getX(i) : i) + first);
    }
  });
  const group = new Group();
  for (const { at, colour, index } of pieces.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute('color', new BufferAttribute(Uint8Array.from(colour, (c) => Math.round(c * 255)), 3, true));
    g.setIndex(at.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(index), 1) : new BufferAttribute(new Uint16Array(index), 1));
    g.computeBoundingSphere();
    const mesh = new Mesh(g, painted);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

/** Whether something is solid scenery, which the drawn look has its own version of. */
export function replaced(thing: Object3D): thing is Mesh {
  return thing instanceof Mesh && thing.material instanceof MeshStandardMaterial && thing.geometry.getAttribute('color') !== undefined || (thing instanceof Mesh && (thing.userData as { less?: Less }).less?.toon !== undefined);
}
