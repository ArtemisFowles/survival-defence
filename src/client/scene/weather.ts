import { BufferAttribute, BufferGeometry, Group, LineSegments, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three';
import type { Point } from '../../data/level';
import { clock } from './materials';
import { scatter } from './scatter';
import { patches } from './textures';

/** Drifting sheets of ground mist, thin over the paths and thick among the trees. */
export function mist(ways: Texture, origin: Vector2, extent: Vector2, size: Vector2, middle: Point): Group {
  const group = new Group();
  const cloud = { value: patches() };
  [9, 24, 44].forEach((height, i) => {
    const material = new ShaderMaterial({
      uniforms: { clock, cloud, ways: { value: ways }, waysAt: { value: origin }, waysSize: { value: extent }, layer: { value: i } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vAt;
        void main() {
          vec4 at = modelMatrix * vec4(position, 1.0);
          vAt = at.xz;
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: `
        uniform sampler2D cloud, ways;
        uniform vec2 waysAt, waysSize;
        uniform float clock, layer;
        varying vec2 vAt;
        void main() {
          vec2 drift = vec2(clock * 7.0, clock * 2.6) * (1.0 + layer * 0.35);
          float a = texture2D(cloud, (vAt + drift) / 1250.0 + layer * 0.31).r;
          float b = texture2D(cloud, (vAt * 1.7 - drift * 0.6) / 980.0 + layer * 0.17).g;
          float inside = (texture2D(ways, (vAt - waysAt) / waysSize).r - 0.5) * 200.0;
          float thick = smoothstep(0.4, 0.7, a * 0.6 + b * 0.4) * mix(1.0, 0.3, smoothstep(-70.0, 0.0, inside));
          gl_FragColor = vec4(0.115, 0.135, 0.145, thick * 0.32);
        }`,
    });
    const sheet = new Mesh(new PlaneGeometry(size.x, size.y).rotateX(-Math.PI / 2), material);
    sheet.position.set(middle.x, height, middle.y);
    sheet.renderOrder = 2 + i;
    group.add(sheet);
  });
  return group;
}

/** Rain falling in a box that follows the camera. */
export class Rain {
  readonly lines: LineSegments<BufferGeometry, ShaderMaterial>;
  private readonly centre = { value: new Vector2() };

  constructor() {
    const drops = 900;
    const at = new Float32Array(drops * 6);
    for (let i = 0; i < drops; i++) {
      const [x, y, z] = [scatter(i), scatter(i + 0.33), scatter(i + 0.66)];
      // The third number of the second point marks it as the top end of the streak.
      at.set([x, y, z, x, y, z + 2], i * 6);
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(at, 3));
    const look = new ShaderMaterial({
      uniforms: { clock, centre: this.centre },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float clock;
        uniform vec2 centre;
        varying float vFade;
        void main() {
          float top = step(1.5, position.z);
          vec3 seed = vec3(position.xy, position.z - top * 2.0);
          vec3 box = vec3(1700.0, 620.0, 1300.0);
          vec3 at = seed * box;
          at.y = mod(at.y - clock * (900.0 + seed.x * 300.0), box.y);
          at.x = mod(at.x - centre.x + at.y * 0.16, box.x) + centre.x - box.x / 2.0;
          at.z = mod(at.z - centre.y, box.z) + centre.y - box.z / 2.0;
          at += vec3(4.5, 30.0, 0.0) * top;
          vFade = 1.0 - top;
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: `
        varying float vFade;
        void main() { gl_FragColor = vec4(0.5, 0.62, 0.78, 0.05 + vFade * 0.17); }`,
    });
    this.lines = new LineSegments(shape, look);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 8;
  }

  follow({ x, y }: Point): void {
    this.centre.value.set(x, y);
  }
}
