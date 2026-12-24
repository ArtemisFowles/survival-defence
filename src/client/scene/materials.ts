import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector2, type Texture, type Vector4, type WebGLProgramParametersWithUniforms } from 'three';
import { crowdShader } from './crowd';
import { LAMPLIGHT, lit } from './field';
import { reflection } from './mirror';
import { bough, fern, grass, patches, paving, rock, soil, timber } from './textures';

// The surfaces of everything solid. Each starts from three.js's physical material,
// and most add a little of their own: moss, damp, or a rim of moonlight.

type Shader = WebGLProgramParametersWithUniforms;


let light = false;
const dressed = new Set<MeshStandardMaterial>();

/** Without the finest picture surfaces do with fewer layers and a rough idea of the sky, and look lamplight up. */
export function lighten(on: boolean): void {
  if (light === on) return;
  light = on;
  for (const material of dressed) dress(material);
}

function dress<M extends MeshStandardMaterial>(material: M): M {
  const { LIGHT: _, ...others } = material.defines ?? {};
  material.defines = light ? { ...others, LIGHT: '' } : others;
  material.needsUpdate = true;
  dressed.add(material);
  material.addEventListener('dispose', () => dressed.delete(material));
  return material;
}

const LIGHTER_SKY = `
  #ifdef LIGHT
    vec3 sky = getIBLIrradiance(geometryNormal);
    irradiance += sky;
    radiance += sky / PI;
    irradiance += vLamp;
  #else
    #include <lights_fragment_maps>
  #endif`;

const swap = (code: string, part: string, by: string) => code.replace(`#include <${part}>`, by);

const LAMP_VERTEX = `varying vec3 vLamp;\nuniform float clock;\n${LAMPLIGHT}`;
const LAMP_HERE = '#ifdef LIGHT\nvLamp = lampLight(vWorldAt, vWorldUp);\n#else\nvLamp = vec3(0.0);\n#endif';

/** Draws nothing. For plain shapes that only throw shadows. */
export const SHADOW_ONLY = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** Passes each point's place and direction in the world on to the fragment shader. */
function addWorld(shader: Shader): void {
  shader.vertexShader = swap(shader.vertexShader, 'common', `#include <common>\nvarying vec3 vWorldAt;\nvarying vec3 vWorldUp;\n${LAMP_VERTEX}`);
  Object.assign(shader.uniforms, lit, { clock });
  shader.vertexShader = swap(
    shader.vertexShader,
    'begin_vertex',
    `#include <begin_vertex>
    vec4 worldAt = vec4(transformed, 1.0);
    vec3 worldUp = objectNormal;
    #ifdef USE_INSTANCING
      worldAt = instanceMatrix * worldAt;
      worldUp = mat3(instanceMatrix) * worldUp;
    #endif
    vWorldAt = (modelMatrix * worldAt).xyz;
    vWorldUp = normalize(mat3(modelMatrix) * worldUp);
    ${LAMP_HERE}`,
  );
  shader.fragmentShader = swap(shader.fragmentShader, 'common', '#include <common>\nvarying vec3 vWorldAt;\nvarying vec3 vWorldUp;\nvarying vec3 vLamp;');
  shader.fragmentShader = swap(shader.fragmentShader, 'lights_fragment_maps', LIGHTER_SKY);
}

/** Time in seconds, shared by everything that moves by itself. */
export const clock = { value: 0 };

const noise = { value: null as Texture | null };
const patchy = () => (noise.value ??= patches());

/** Worn stone, mossy on top and darkened to `foot` at ground level. Coloured by vertex or copy. */
export function stoneMaterial(moss = 0.4, foot = 0.35): MeshStandardMaterial {
  const { colour, relief } = rock();
  const material = new MeshStandardMaterial({ map: colour, normalMap: relief, normalScale: new Vector2(2.1, 2.1), vertexColors: true, roughness: 0.62 });
  patchy();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { patchMap: noise, mossy: { value: moss }, foot: { value: foot } });
    addWorld(shader);
    let code = shader.fragmentShader;
    code = swap(code, 'common', '#include <common>\nuniform sampler2D patchMap;\nuniform float mossy, foot;\nfloat wet;');
    code = swap(
      code,
      'color_fragment',
      `#include <color_fragment>
      vec4 patchy = texture2D(patchMap, vWorldAt.xz / 170.0 + vWorldAt.y / 240.0);
      float moss = smoothstep(0.42, 0.62, patchy.r * 0.75 + max(vWorldUp.y, 0.0) * 0.32 - 0.04) * mossy;
      moss *= 0.35 + 0.65 * smoothstep(-0.2, 0.7, vWorldUp.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.041, 0.034) * (0.5 + patchy.g * 1.1), moss * 0.7);
      // Grime runs in broad patches over many stones at once.
      vec4 broad = texture2D(patchMap, vec2(vWorldAt.x + vWorldAt.y * 0.3, vWorldAt.z) / 620.0);
      diffuseColor.rgb *= 0.62 + smoothstep(0.35, 0.65, broad.b) * 0.5;
      diffuseColor.rgb *= vec3(0.985, 0.975, 1.02);
      // Damp streaks, and no light reaching the very foot.
      wet = smoothstep(0.4, 0.65, patchy.b);
      diffuseColor.rgb *= (1.0 - wet * 0.4) * mix(foot, 1.0, smoothstep(-2.0, 20.0, vWorldAt.y));`,
    );
    code = swap(code, 'roughnessmap_fragment', `#include <roughnessmap_fragment>
      // Slick on wet tops, gritty in moss.
      roughnessFactor = mix(mix(roughnessFactor + 0.12, 0.2, wet * smoothstep(0.3, 0.9, vWorldUp.y) * 0.85), 0.88, moss);`);
    shader.fragmentShader = code;
  };
  return dress(material);
}

export function timberMaterial(): MeshStandardMaterial {
  const { colour, relief } = timber();
  const material = new MeshStandardMaterial({ map: colour, normalMap: relief, normalScale: new Vector2(1.1, 1.1), vertexColors: true, roughness: 0.6 });
  material.onBeforeCompile = (shader) => {
    addWorld(shader);
    shader.fragmentShader = swap(
      shader.fragmentShader,
      'color_fragment',
      '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.4, 1.0, smoothstep(-2.0, 18.0, vWorldAt.y));',
    );
  };
  return dress(material);
}

/** Pictures of leaves on flat cards. */
export function leafMaterial(kind: 'bough' | 'fern' | 'grass'): MeshStandardMaterial {
  const picture = { bough, fern, grass }[kind]();
  const material = new MeshStandardMaterial({ map: picture, alphaTest: 0.3, side: DoubleSide, roughness: 0.75, envMapIntensity: 0.5 });
  material.onBeforeCompile = (shader) => {
    addWorld(shader);
    // Both sides of a card are lit alike, from the direction the whole plant faces.
    shader.fragmentShader = swap(
      shader.fragmentShader,
      'normal_fragment_begin',
      'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
    shader.fragmentShader = swap(
      shader.fragmentShader,
      'color_fragment',
      `#include <color_fragment>\ndiffuseColor.rgb *= mix(0.3, 1.0, smoothstep(0.0, ${kind === 'bough' ? '95.0' : '9.0'}, vWorldAt.y));`,
    );
  };
  return dress(material);
}

/** Skin, cloth, leather, metal and so on, each point of a figure saying which it is and how it shines. */
export function figureMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 2.1 });
  patchy();
  material.onBeforeCompile = figureShader;
  return dress(material);
}

/** The same for a crowd, which keeps its joints in a picture and its tints with them. */
export function crowdMaterial(joints: { value: Texture }): MeshStandardMaterial {
  const material = figureMaterial();
  material.onBeforeCompile = (shader) => {
    crowdShader(shader);
    figureShader(shader);
    shader.uniforms.joints = joints;
    shader.vertexShader = shader.vertexShader.replace('varying vec4 vFeel;', 'varying vec4 vFeel;\nvarying vec3 vTint;').replace('vFeel = feel;', 'vFeel = feel;\nvTint = crowdTint;');
    shader.fragmentShader = shader.fragmentShader.replace('varying vec4 vFeel;', 'varying vec4 vFeel;\nvarying vec3 vTint;').replace('totalEmissiveRadiance += vColor.rgb * vFeel.w;', 'totalEmissiveRadiance += vColor.rgb * vFeel.w + vTint;');
  };
  return material;
}

// One function for all, so they share one compiled shader.
function figureShader(shader: Shader): void {
  Object.assign(shader.uniforms, { patchMap: noise, clock }, lit);
  let code = shader.vertexShader;
  code = swap(
    code,
    'common',
    `#include <common>
    attribute vec4 feel;
    attribute float grain;
    varying vec4 vFeel;
    varying float vGrain;
    varying vec3 vOwn, vWorldAt, vWorldUp;
    ${LAMP_VERTEX}`,
  );
  code = swap(
    code,
    'skinning_vertex',
    `#include <skinning_vertex>
    vFeel = feel;
    vGrain = grain;
    vOwn = position;
    vWorldAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vWorldUp = normalize(mat3(modelMatrix) * objectNormal);
    ${LAMP_HERE}`,
  );
  shader.vertexShader = code;
  code = shader.fragmentShader;
  code = swap(
    code,
    'common',
    `#include <common>
    uniform sampler2D patchMap;
    varying vec4 vFeel;
    varying float vGrain;
    varying vec3 vOwn, vWorldAt, vWorldUp, vLamp;
    vec4 cloud(vec3 p, float size) {
      vec3 q = p / size;
      return texture2D(patchMap, q.xy + q.z * vec2(0.71, 0.37));
    }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    /** Fine scratches, each running its own way. */
    float scratches(vec2 p) {
      float mark = 0.0;
      for (int i = 0; i < 3; i++) {
        float a = float(i) * 1.9 + 0.4;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
        vec2 cell = floor(q * vec2(0.22, 1.5) + float(i) * 7.0);
        float r = hash(cell);
        float line = abs(fract(q.y * 1.5) - 0.5);
        mark = max(mark, step(0.72, r) * smoothstep(0.22, 0.0, line));
      }
      return mark;
    }
    // Set by the surface: how much its colour changes, and how rough and how metal it is.
    float feelTone, feelRough, feelMetal;
    vec3 feelStain;
    /** How far the surface stands out, for detail too small for its shape. */
    #ifndef LIGHT
    float heightAt(vec3 p) {
      int g = int(vGrain + 0.5);
      if (g == 8) {
        vec2 q = vec2(p.x + p.z * 1.1, p.y) / vec2(1.5, 1.05);
        q.x += mod(floor(q.y), 2.0) * 0.5;
        return smoothstep(0.24, 0.0, abs(length((fract(q) - 0.5) * vec2(1.0, 1.15)) - 0.34)) * 0.32;
      }
      if (g == 5) return texture2D(patchMap, vec2((p.x + p.z) / 6.0, p.y / 40.0)).a * 0.9;
      if (g == 7) return texture2D(patchMap, vec2((p.x + p.z) / 8.0, p.y / 36.0)).a * 1.7;
      vec4 mid = cloud(p, 13.0), small = cloud(p, 5.0);
      if (g == 3) return mid.b * 0.62 + small.g * 0.13;
      if (g == 0) return small.g * 0.34 + mid.r * 0.6 + smoothstep(0.06, 0.0, abs(cloud(p, 21.0).b - 0.5)) * 0.07 * smoothstep(0.4, 0.65, cloud(p, 34.0).r);
      if (g == 1) return mid.r * 0.6 + small.b * 0.26;
      if (g == 2) return small.g * 0.45 - smoothstep(0.06, 0.0, abs(cloud(p, 9.0).a - 0.5)) * 0.22 + mid.r * 0.2;
      if (g == 4) return mid.r * 1.2 + small.g * 0.45;
      return small.g * 0.3;
    }
    #endif
    void feelSurface(vec3 p, float bend) {
      int g = int(vGrain + 0.5);
      vec4 broad = cloud(p, 34.0), mid = cloud(p, 13.0), small = cloud(p, 5.0);
      float ridge = smoothstep(0.012, 0.09, bend), nook = smoothstep(-0.01, -0.12, bend);
      feelTone = 1.0; feelRough = vFeel.y; feelMetal = vFeel.x; feelStain = vec3(1.0);
      #ifdef LIGHT
      feelTone = 0.6 + mid.g * 0.55 + small.r * 0.2 + ridge * 0.6 - nook * 0.35;
      feelRough += (small.b - 0.5) * 0.3 - ridge * 0.1;
      #else
      if (g == 3) {
        // Steel: beaten, scratched, bright where it is rubbed and foul in the corners.
        float marks = scratches(vec2(p.x + p.z, p.y));
        float foul = clamp(smoothstep(0.5, 0.7, broad.g * 0.5 + mid.r * 0.5) * 0.75 + nook, 0.0, 1.0);
        feelTone = 0.72 + mid.a * 0.5 + marks * 0.3 + ridge * 0.85;
        feelStain = mix(vec3(1.0), vec3(0.42, 0.34, 0.27), foul * 0.8);
        feelRough += (small.r - 0.5) * 0.3 + foul * 0.34 - ridge * 0.16 - marks * 0.1;
        feelMetal *= 1.0 - foul * 0.45;
      } else if (g == 8) {
        // Mail: rows of rings, every other row set half a ring along.
        vec2 q = vec2(p.x + p.z * 1.1, p.y) / vec2(1.5, 1.05);
        q.x += mod(floor(q.y), 2.0) * 0.5;
        vec2 c = fract(q) - 0.5;
        float ring = smoothstep(0.2, 0.0, abs(length(c * vec2(1.0, 1.15)) - 0.36));
        feelTone = 0.22 + ring * 1.3 + (mid.a - 0.5) * 0.5;
        feelRough += (1.0 - ring) * 0.35;
      } else if (g == 0) {
        // Skin: blotched, veined, with sweat and rain on it.
        float vein = smoothstep(0.05, 0.0, abs(cloud(p, 21.0).b - 0.5)) * smoothstep(0.45, 0.65, broad.r);
        feelTone = 0.62 + broad.a * 0.42 + mid.g * 0.36 + small.r * 0.12 + ridge * 0.35 - nook * 0.4;
        feelStain = mix(vec3(1.0), vec3(0.78, 0.62, 0.72), vein * 0.8) * mix(vec3(1.0), vec3(1.16, 0.88, 0.8), smoothstep(0.5, 0.7, mid.b) * 0.55);
        feelRough += 0.1 + (small.b - 0.5) * 0.45 - ridge * 0.14 + (mid.a - 0.5) * 0.3;
      } else if (g == 1) {
        feelTone = 0.66 + mid.g * 0.5 + small.a * 0.16 + ridge * 0.35 - nook * 0.3;
        feelStain = mix(vec3(1.0), vec3(0.72, 0.62, 0.5), smoothstep(0.52, 0.7, broad.b) * 0.7);
      } else if (g == 2) {
        float crease = smoothstep(0.05, 0.0, abs(cloud(p, 9.0).a - 0.5));
        feelTone = 0.62 + mid.b * 0.55 - crease * 0.25 + ridge * 0.9 - nook * 0.35;
        feelRough += (small.a - 0.5) * 0.4 - ridge * 0.12;
      } else if (g == 5) {
        float hair = texture2D(patchMap, vec2((p.x + p.z) / 6.0, p.y / 40.0)).a;
        feelTone = 0.42 + hair * 1.05 + (mid.g - 0.5) * 0.5;
      } else if (g == 7) {
        float strand = texture2D(patchMap, vec2((p.x + p.z) / 8.0, p.y / 36.0)).a;
        feelTone = 0.5 + strand * 0.85 + ridge * 0.3 - nook * 0.4;
      } else if (g == 4) {
        feelTone = 0.6 + mid.a * 0.5 + small.g * 0.3 + ridge * 0.5 - nook * 0.4;
        feelStain = mix(vec3(1.0), vec3(0.72, 0.74, 0.5), smoothstep(0.52, 0.66, broad.g) * 0.65);
      } else {
        feelTone = 0.66 + small.r * 0.4 + mid.g * 0.3 + ridge * 0.25 - nook * 0.35;
        feelRough += (small.b - 0.5) * 0.3;
      }
      #endif
    }`,
  );
  code = swap(
    code,
    'color_fragment',
    `#include <color_fragment>
    {
      // How sharply it bends here: above 0 on edges, below 0 in creases.
      vec3 up = normalize(vNormal), ax = dFdx(vViewPosition), ay = dFdy(vViewPosition);
      float bend = -(dot(dFdx(up), ax) + dot(dFdy(up), ay)) / max(1e-4, dot(ax, ax) + dot(ay, ay));
      feelSurface(vOwn, clamp(bend, -1.0, 1.0));
    }
    diffuseColor.rgb *= feelTone * feelStain;
    // Mud climbs a little way up from the ground, in splashes.
    float splash = smoothstep(17.0, 0.0, vWorldAt.y + (cloud(vOwn, 11.0).r - 0.5) * 22.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.039, 0.028), splash * 0.72);
    diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 20.0, vWorldAt.y));`,
  );
  code = swap(code, 'roughnessmap_fragment', 'float roughnessFactor = clamp(mix(feelRough, 0.7, splash * 0.6), 0.1, 1.0);');
  code = swap(code, 'metalnessmap_fragment', 'float metalnessFactor = feelMetal * (1.0 - splash * 0.7);');
  code = swap(
    code,
    'normal_fragment_maps',
    `#ifndef LIGHT
    {
      vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
      vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
      float det = dot(dpx, r1);
      float here = heightAt(vOwn);
      vec3 slope = sign(det) * ((heightAt(vOwn + dFdx(vOwn)) - here) * r1 + (heightAt(vOwn + dFdy(vOwn)) - here) * r2);
      normal = normalize(abs(det) * normal + slope * 0.85);
    }
    #endif`,
  );
  code = swap(
    code,
    'emissivemap_fragment',
    `#include <emissivemap_fragment>
    totalEmissiveRadiance += vColor.rgb * vFeel.w;
    // The moon catches the edges.
    float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.5);
    totalEmissiveRadiance += (vec3(0.05, 0.065, 0.085) + diffuseColor.rgb * 0.45) * rim * smoothstep(-0.3, 0.7, vWorldUp.y) * vFeel.z;`,
  );
  code = swap(code, 'lights_fragment_maps', '#ifdef LIGHT\nirradiance += vLamp;\n#endif\n#include <lights_fragment_maps>');
  code = swap(code, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= vFeel.z;\nreflectedLight.indirectSpecular *= vFeel.z * vFeel.z * mix(1.0, 2.5, feelMetal);');
  shader.fragmentShader = code;
}

/** Plain iron, for braziers and bands. */
export const iron = () => new MeshStandardMaterial({ color: '#33363b', roughness: 0.45, metalness: 0.8 });

/**
 * The ground: paving on the paths, forest floor elsewhere, mud and water between.
 * Given `painting`, it is laid out flat to be drawn into a picture: the part of the map from that corner and of that size.
 * `ways` holds how far inside a path each place is in red, and how shaded in green.
 */
export function landMaterial(ways: Texture, origin: Vector2, extent: Vector2, painting?: { value: Vector4 }): MeshStandardMaterial {
  const [stone, earth] = [paving(), soil()];
  const material = new MeshStandardMaterial({ color: new Color('#ffffff'), roughness: 1, envMapIntensity: 0.9 });
  patchy();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      patchMap: noise,
      ways: { value: ways },
      waysAt: { value: origin },
      waysSize: { value: extent },
      stoneColour: { value: stone.colour },
      stoneRelief: { value: stone.relief },
      earthColour: { value: earth.colour },
      earthRelief: { value: earth.relief },
      clock,
      ...reflection,
    });
    addWorld(shader);
    let code = shader.fragmentShader;
    code = swap(
      code,
      'common',
      `#include <common>
      uniform sampler2D patchMap, ways, stoneColour, stoneRelief, earthColour, earthRelief;
      uniform vec2 waysAt, waysSize;
      uniform float clock, mirrorPower;
      uniform sampler2D mirrorMap;
      uniform mat4 mirrorAt;
      vec3 landUp;
      float landRough, landShade, landWater, landSheen;

      // Rings spreading from raindrops: one at a time in each square of a grid.
      vec2 ripple(vec2 p, float cell) {
        vec2 id = floor(p / cell);
        float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
        float t = fract(clock * 0.9 + r);
        float turn = floor(clock * 0.9 + r);
        vec2 middle = 0.3 + 0.4 * fract(vec2(r * 17.0, r * 31.0) + turn * vec2(0.37, 0.71));
        vec2 d = fract(p / cell) - middle;
        float away = length(d);
        float wave = sin((away - t * 0.3) * 70.0) * smoothstep(0.07, 0.0, abs(away - t * 0.3)) * (1.0 - t);
        return d / max(away, 0.001) * wave;
      }`,
    );
    code = swap(
      code,
      'map_fragment',
      `vec2 at = vWorldAt.xz;
      vec4 way = texture2D(ways, (at - waysAt) / waysSize);
      float inside = (way.r - 0.5) * 200.0;
      vec4 big = texture2D(patchMap, at / 1150.0);
      vec4 mid = texture2D(patchMap, at / 260.0);
      // The same stones laid twice, at an angle and a scale of their own, in patches, so no eye finds the repeat.
      #ifdef LIGHT
      vec4 sc = texture2D(stoneColour, at / 200.0);
      vec3 sr = texture2D(stoneRelief, at / 200.0).xyw;
      #else
      vec2 there2 = mat2(0.0, -1.0, 1.0, 0.0) * at / 223.0 + 0.37;
      float other = step(0.5, texture2D(patchMap, at / 830.0 + 0.21).a * 0.8 + mid.r * 0.2);
      vec4 sc = mix(texture2D(stoneColour, at / 200.0), texture2D(stoneColour, there2), other);
      vec3 sr = mix(texture2D(stoneRelief, at / 200.0).xyw, texture2D(stoneRelief, there2).xyw, other);
      vec2 turned = sr.xy * 2.0 - 1.0;
      sr.xy = mix(sr.xy, vec2(turned.y, -turned.x) * 0.5 + 0.5, other);
      #endif
      vec4 ec = texture2D(earthColour, at / 390.0);
      vec3 er = texture2D(earthRelief, at / 390.0).xyw;
      vec4 tiny = texture2D(patchMap, at / 61.0);

      // Paving, broken by mud that fills the low places first, and drags out along the way.
      float mud = smoothstep(0.585, 0.68, big.g * 0.55 + mid.g * 0.45 - (sc.a - 0.45) * 0.26 + (tiny.g - 0.5) * 0.12);
      mud = max(mud, smoothstep(27.0, 18.0, inside + (mid.r - 0.5) * 34.0 + (tiny.r - 0.5) * 14.0 - sc.a * 8.0));
      float paved = smoothstep(21.0, 23.0, inside) * (1.0 - mud);
      float onPath = smoothstep(19.0, 24.0, inside);
      vec3 muddy = vec3(0.054, 0.046, 0.038) * (0.35 + ec.a * 1.3 + (tiny.b - 0.5) * 0.5);
      vec3 bare = mix(ec.rgb * (0.7 + mid.a * 0.55), muddy, onPath);
      // Rough, yellowed grass between the kerbs and the walls.
      bare *= mix(vec3(1.0), vec3(1.2, 1.08, 0.68), smoothstep(-24.0, -4.0, inside) * smoothstep(26.0, 18.0, inside));
      // A film of dirt dulls the stones, unevenly.
      vec3 slabs = sc.rgb * (0.6 + big.b * 0.75);
      // Grime over many stones at once: soot, silt and old spills.
      vec4 grime = texture2D(patchMap, at / 610.0 + 0.4);
      slabs *= mix(0.42, 1.12, smoothstep(0.36, 0.62, grime.r * 0.65 + tiny.b * 0.35));
      slabs = mix(slabs, slabs * vec3(0.8, 0.95, 0.92), smoothstep(0.5, 0.66, grime.g));
      slabs = mix(slabs, vec3(0.075, 0.062, 0.047) * (0.7 + tiny.a * 0.6), smoothstep(0.45, 0.72, mid.g) * 0.5);
      vec3 land = mix(bare, slabs, paved);
      float height = mix(ec.a * 0.62, sc.a, paved);
      vec2 slope = (mix(er.xy, sr.xy, paved) * 2.0 - 1.0) * mix(1.15, 1.55, paved);
      landRough = mix(mix(er.z, 0.62 - (tiny.r - 0.5) * 0.3, onPath), sr.z, paved);
      // Joints hold grit and moss: rough, where the tops are worn smooth.
      float crevice = smoothstep(0.5, 0.26, sc.a) * paved;
      landRough = mix(landRough, 0.84, crevice);

      // Rain lies as a film over everything, and gathers in the low places.
      float damp = smoothstep(0.36, 0.6, big.r * 0.45 + mid.b * 0.55) * onPath;
      float basin = smoothstep(0.49, 0.61, big.r * 0.4 + mid.b * 0.6 + (tiny.g - 0.5) * 0.05) * smoothstep(25.0, 38.0, inside);
      float depth = basin * 0.62 - height + (tiny.r - 0.5) * 0.06;
      landWater = smoothstep(0.0, 0.07, depth);
      float shore = smoothstep(-0.16, 0.0, depth);
      land *= mix(1.0, 0.5, max(shore, damp * 0.55));
      land = mix(land, vec3(0.03, 0.026, 0.021), landWater * smoothstep(0.0, 0.3, depth) * 0.85);
      float slick = damp * smoothstep(0.42, 0.62, sc.a) * paved;
      landRough = mix(landRough, 0.15 + tiny.g * 0.08, max(slick * 0.9, shore * (1.0 - crevice) * 0.75));
      landRough = mix(landRough, 0.09, landWater);
      vec2 rings = vec2(0.0);
      #ifndef LIGHT
      rings = (ripple(at, 34.0) + ripple(at + 19.0, 47.0)) * 0.24;
      #endif
      rings += (texture2D(patchMap, at / 44.0 + clock * vec2(0.031, 0.017)).rg - 0.5) * 0.09;
      slope = mix(slope * mix(1.0, 0.75, shore), rings, landWater);
      landSheen = max(landWater, (1.0 - smoothstep(0.2, 0.62, landRough)) * 0.3 * onPath);
      landUp = normalize(vec3(slope.x, sqrt(max(0.05, 1.0 - dot(slope, slope))), slope.y));
      // Detail finer than a dot of the screen would sparkle, so it counts as roughness.
      vec3 jump = fwidth(landUp);
      landRough = sqrt(landRough * landRough + min(0.2, dot(jump, jump) * 0.35 * (1.0 - landWater)));
      // Dark lines where the kerbstones sit.
      landShade = way.g * (1.0 - 0.5 * exp(-abs(abs(inside - 23.0) - 3.4) / 1.8));
      diffuseColor.rgb = land * mix(0.05, 1.0, landShade);`,
    );
    code = swap(code, 'roughnessmap_fragment', 'float roughnessFactor = clamp(landRough, 0.05, 1.0);');
    // Not true to life, but it gives water the mirror look that a still photograph has.
    code = swap(code, 'metalnessmap_fragment', 'float metalnessFactor = landWater * 0.18;');
    // What stands on wet ground is seen in it: sharp in water, and drawn out long on damp stone.
    code = swap(
      code,
      'opaque_fragment',
      `if (landSheen > 0.02 && mirrorPower > 0.0) {
        vec4 seen = mirrorAt * vec4(vWorldAt.x, 0.0, vWorldAt.z, 1.0);
        vec2 spot = seen.xy / seen.w * 0.5 + 0.5 + landUp.xz * vec2(0.055, 0.075) * mix(0.55, 1.0, landWater);
        float soft = mix(3.6, 0.0, landWater);
        vec3 glint = vec3(0.0);
        for (int i = 0; i < 5; i++) {
          vec4 there = texture2D(mirrorMap, spot + vec2(0.0, (float(i) - 2.0) * mix(0.014, 0.0012, landWater)), soft);
          // Where nothing stands there is torn, moonlit cloud.
          vec3 cloud = vec3(0.026, 0.033, 0.042) * (0.25 + 1.9 * smoothstep(0.45, 0.68, texture2D(patchMap, spot * 0.8 + vWorldAt.xz / 2100.0).b));
          glint += min(mix(cloud, there.rgb, clamp(there.a, 0.0, 1.0)), vec3(5.0));
        }
        outgoingLight += glint * 0.2 * mix(landSheen, 0.7, landWater) * mix(0.35, 1.0, landShade) * mirrorPower;
      }
      #include <opaque_fragment>`,
    );
    code = swap(code, 'normal_fragment_maps', 'normal = normalize((viewMatrix * vec4(landUp, 0.0)).xyz);');
    if (painting) {
      shader.uniforms.place = painting;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 place;');
      shader.vertexShader = shader.vertexShader.replace(/}\s*$/, 'vWorldAt = vec3(place.xy + uv * place.zw, 0.0).xzy;\nvWorldUp = vec3(0.0, 1.0, 0.0);\nvViewPosition = -(viewMatrix * vec4(vWorldAt, 1.0)).xyz;\ngl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);\n}');
    }
    code = swap(code, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= landShade;\nreflectedLight.indirectSpecular *= landShade;\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.55));\nreflectedLight.directSpecular *= 1.0 + 2.6 * landSheen;');
    shader.fragmentShader = code;
  };
  if (painting) material.customProgramCacheKey = () => 'painting';
  return painting ? material : dress(material);
}
