import {
  HalfFloatType,
  HemisphereLight,
  DirectionalLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Point } from '../../data/level';
import { FLASHES, lit, REACH, type LightField } from './field';
import type { Lamp } from './lamps';
import { landMaterial } from './materials';
import { patches } from './textures';

// The ground is by far the costliest surface: a dozen layers of stone, mud and water, on most
// of the screen. It never changes, and the camera always looks the same way, so when the game
// loads it is painted once into a large picture, wet gleam and lamplight and all.

/** The picture reaches this far past the map. Beyond it a rougher one will do. */
const EDGE = 260;
const TILES = 8;
/** Lamps at work on any one tile. */
const LIGHTS = 14;
/** The picture holds roots, so that dark places keep their steps, of light up to this strong. */
const BRIGHTEST = 2;

export type Style = 'real' | 'toon';

export interface Land {
  ways: Texture;
  origin: Vector2;
  extent: Vector2;
  size: Vector2;
  middle: Point;
  lamps: Lamp[];
  field: LightField;
}

const both = {
  near: { value: null as Texture | null },
  far: { value: null as Texture | null },
  /** Corner and one over the size of each. */
  nearAt: { value: new Vector4() },
  farAt: { value: new Vector4() },
};

const LOOK_UP = `
  uniform sampler2D near, far;
  uniform vec4 nearAt, farAt;
  vec4 painted(vec2 at) {
    vec2 spot = (at - nearAt.xy) * nearAt.zw;
    vec2 in2 = min(spot, 1.0 - spot);
    // Both are read every time, as reading only sometimes upsets how the card picks sizes.
    vec4 rough = texture2D(far, (at - farAt.xy) * farAt.zw), fine = texture2D(near, spot);
    return mix(rough, fine, smoothstep(0.0, 0.02, min(in2.x, in2.y)));
  }`;

/** Shows the painted ground, with the moving shadows laid over it. */
export function floorMaterial(style: Style): ShaderMaterial {
  if (style === 'toon') {
    return new ShaderMaterial({
      uniforms: { ...both, ...lit },
      toneMapped: false,
      vertexShader: 'varying vec2 vAt;\nvoid main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xz; gl_Position = projectionMatrix * viewMatrix * at; }',
      fragmentShader: `
        varying vec2 vAt;
        uniform vec3 flashAt[${FLASHES}], flashColour[${FLASHES}];
        ${LOOK_UP}
        void main() {
          vec3 c = painted(vAt).rgb;
          for (int i = 0; i < ${FLASHES}; i++) {
            vec2 to = flashAt[i].xz - vAt;
            float fade = max(0.0, 1.0 - dot(to, to) / 26000.0);
            c += flashColour[i] * fade * fade * 0.000012 * (0.3 + c);
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  }
  return new ShaderMaterial({
    uniforms: { ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]), ...both, ...lit },
    lights: true,
    fog: true,
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec2 vAt;
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        vAt = (modelMatrix * vec4(position, 1.0)).xz;
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      varying vec2 vAt;
      uniform vec3 flashAt[${FLASHES}], flashColour[${FLASHES}];
      ${LOOK_UP}
      void main() {
        vec4 seen = painted(vAt);
        vec3 c = seen.rgb * seen.rgb * ${BRIGHTEST.toFixed(1)};
        vec3 own = c;
        c *= 1.0 - seen.a * (1.0 - getShadowMask());
        for (int i = 0; i < ${FLASHES}; i++) {
          vec3 to = flashAt[i] - vec3(vAt.x, 0.0, vAt.y);
          float away = dot(to, to), fade = max(0.0, 1.0 - away / 90000.0);
          c += flashColour[i] * fade * fade * flashAt[i].y / (max(away, 300.0) * sqrt(max(away, 300.0))) * (0.008 + own * 0.25);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** A drawn floor: paving with dark joints, grass, and flat pools of lamplight. One go, with none of the work of the real one. */
function paintToon(gl: WebGLRenderer, { ways, origin, extent, size, middle, field }: Land, wide: number): void {
  const place = { value: new Vector4() };
  const quad = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: { place, ways: { value: ways }, waysAt: { value: new Vector4(origin.x, origin.y, 1 / extent.x, 1 / extent.y) }, moonField: { value: field.moon }, patchMap: { value: patches() }, ...lit },
      blending: NoBlending,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 vUv;
        uniform vec4 place, waysAt, fieldAt;
        uniform sampler2D ways, moonField, patchMap, lampField;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float steps(float t, float n) { float s = t * n, low = floor(s); return (low + smoothstep(0.42, 0.58, s - low)) / n; }
        void main() {
          vec2 at = place.xy + vUv * place.zw;
          vec2 spot = (at - waysAt.xy) * waysAt.zw;
          vec4 way = texture2D(ways, spot);
          vec4 broad = texture2D(patchMap, at / 900.0), mid = texture2D(patchMap, at / 240.0);
          float inside = (way.r - 0.5) * 200.0 + (mid.r - 0.5) * 16.0;
          // Rows of stones, none of them quite straight.
          vec2 q = at + (texture2D(patchMap, at / 190.0 + 0.3).rg - 0.5) * 22.0;
          float row = floor(q.y / 34.0);
          q.x += hash(vec2(row, 7.0)) * 60.0;
          vec2 cell = vec2(floor(q.x / 52.0), row);
          vec2 in2 = vec2(fract(q.x / 52.0) * 52.0, fract(q.y / 34.0) * 34.0);
          float rim = min(min(in2.x, 52.0 - in2.x), min(in2.y, 34.0 - in2.y));
          float tone = floor(hash(cell) * 3.0) / 3.0;
          vec3 stone = mix(vec3(0.3, 0.345, 0.42), vec3(0.4, 0.45, 0.53), tone);
          stone = mix(stone, vec3(0.32, 0.36, 0.4), smoothstep(0.5, 0.54, broad.g * 0.6 + mid.g * 0.4) * 0.6);
          // A light upper edge and a dark joint.
          stone *= 1.0 + 0.16 * smoothstep(2.0, 2.8, in2.y) * smoothstep(6.0, 5.0, in2.y);
          stone = mix(vec3(0.17, 0.2, 0.26), stone, smoothstep(1.2, 2.2, rim));
          vec3 grass = mix(vec3(0.13, 0.23, 0.22), vec3(0.18, 0.31, 0.26), steps(clamp(broad.r * 0.5 + mid.b * 0.8 - 0.15, 0.0, 1.0), 4.0));
          float path = smoothstep(17.0, 19.0, inside);
          vec3 c = mix(grass, stone, path);
          c *= 1.0 - 0.5 * smoothstep(3.5, 2.5, abs(inside - 17.0));
          c *= mix(0.5, 1.0, smoothstep(0.1, 0.8, way.g));
          c *= mix(0.62, 1.0, texture2D(moonField, spot).r);
          vec3 lamp = texture2D(lampField, (at - fieldAt.xy) * fieldAt.zw).rgb * 0.6;
          float strong = max(lamp.r, max(lamp.g, lamp.b));
          vec3 hue = lamp / max(strong, 0.001);
          c += (0.12 + c * 1.1) * hue * steps(strong / (strong + 4.0), 5.0) * mix(0.55, 1.0, way.g);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  const paint = (across: number, corner: Vector2, reach: Vector2): Texture => {
    const picture = new WebGLRenderTarget(across, across, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4 });
    place.value.set(corner.x, corner.y, reach.x, reach.y);
    gl.setRenderTarget(picture);
    quad.render(gl);
    return picture.texture;
  };
  setPictures(paint, middle, size, wide);
  gl.setRenderTarget(null);
  quad.dispose();
}

/** One picture of the map and what is round it, and a rougher one of everything as far as can be seen. */
function setPictures(paint: (across: number, corner: Vector2, reach: Vector2, tiles: number) => Texture, middle: Point, size: Vector2, wide: number): void {
  both.near.value?.dispose();
  both.far.value?.dispose();
  const corner = new Vector2(-EDGE, -EDGE);
  const reach = new Vector2(middle.x * 2 + EDGE * 2, middle.y * 2 + EDGE * 2);
  both.near.value = paint(wide, corner, reach, TILES);
  both.nearAt.value.set(corner.x, corner.y, 1 / reach.x, 1 / reach.y);
  const outer = new Vector2(middle.x - size.x / 2, middle.y - size.y / 2);
  // Far from the map there are no lamps to lose.
  both.far.value = paint(1024, outer, size, 4);
  both.farAt.value.set(outer.x, outer.y, 1 / size.x, 1 / size.y);
}

/** Paints the ground. Takes about as long as a few ordinary frames. */
export function paintFloor(gl: WebGLRenderer, sky: Texture | null, skyPower: number, moonColour: { colour: string; power: number }, from: readonly [number, number, number], land: Land, style: Style, wide: number): void {
  if (style === 'toon') return paintToon(gl, land, wide);
  const { ways, origin, extent, size, middle, lamps } = land;
  const place = { value: new Vector4() };
  const material = landMaterial(ways, origin, extent, place);
  const scene = new Scene();
  scene.environment = sky;
  scene.environmentIntensity = skyPower;
  const moon = new DirectionalLight(moonColour.colour, moonColour.power);
  moon.position.set(...from);
  const lights = Array.from({ length: LIGHTS }, () => new PointLight('#ffffff', 0, REACH, 2));
  const mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
  mesh.frustumCulled = false;
  const hemisphere = new HemisphereLight('#6f8096', '#1d2229', 0.55);
  scene.add(mesh, moon, hemisphere, ...lights);
  // Looks the way the game does, so that what is wet gleams as it would there.
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 10);
  camera.position.set(0, 1, 1);
  camera.lookAt(0, 0, 0);
  const cell = wide / TILES;
  const [dark, whole] = [0, 1].map(() => new WebGLRenderTarget(cell, cell, { type: HalfFloatType, depthBuffer: false })) as [WebGLRenderTarget, WebGLRenderTarget];
  const mixing = { unlit: { value: dark.texture }, whole: { value: whole.texture } };
  const mix = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: mixing,
      blending: NoBlending,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D unlit, whole;
        void main() {
          vec3 c = max(texture2D(whole, vUv).rgb, 0.0), d = max(texture2D(unlit, vUv).rgb, 0.0);
          float all = c.r + c.g + c.b;
          gl_FragColor = vec4(sqrt(min(c / ${BRIGHTEST.toFixed(1)}, 1.0)), clamp(1.0 - (d.r + d.g + d.b) / max(all, 1e-5), 0.0, 1.0));
        }`,
    }),
  );
  const { autoClear } = gl;
  const paint = (across: number, corner: Vector2, reach: Vector2, tiles: number): Texture => {
    const picture = new WebGLRenderTarget(across, across, { depthBuffer: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4 });
    const each = across / tiles;
    for (let j = 0; j < tiles; j++) for (let i = 0; i < tiles; i++) {
      const [x, y] = [corner.x + (reach.x * i) / tiles, corner.y + (reach.y * j) / tiles];
      const [w, h] = [reach.x / tiles, reach.y / tiles];
      place.value.set(x, y, w, h);
      const near = lamps
        .map((lamp) => ({ lamp, away: Math.hypot(Math.max(x - lamp.x, 0, lamp.x - x - w), Math.max(y - lamp.y, 0, lamp.y - y - h)) }))
        .filter(({ away }) => away < REACH)
        .sort((a, b) => a.away - b.away);
      lights.forEach((light, k) => {
        const lamp = near[k]?.lamp;
        light.intensity = lamp ? lamp.power * 15000 * 0.9 : 0;
        if (!lamp) return;
        light.color.set(lamp.colour);
        light.position.set(lamp.x, lamp.height, lamp.y);
      });
      for (const [to, power] of [[dark, 0], [whole, moonColour.power]] as const) {
        moon.intensity = power;
        gl.setRenderTarget(to);
        gl.render(scene, camera);
      }
      picture.viewport.set(i * each, j * each, each, each);
      picture.scissor.copy(picture.viewport);
      picture.scissorTest = true;
      picture.texture.generateMipmaps = i === tiles - 1 && j === tiles - 1;
      gl.setRenderTarget(picture);
      gl.autoClear = false;
      mix.render(gl);
      gl.autoClear = autoClear;
    }
    return picture.texture;
  };
  setPictures(paint, middle, size, wide);
  gl.setRenderTarget(null);
  for (const thing of [dark, whole, material, mesh.geometry, mix, mix.material as ShaderMaterial]) thing.dispose();
}
