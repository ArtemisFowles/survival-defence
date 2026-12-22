import { Color, DoubleSide, MeshStandardMaterial, Vector2, type Texture, type WebGLProgramParametersWithUniforms } from 'three';
import { bough, fern, grass, patches, paving, rock, soil, timber } from './textures';

// The surfaces of everything solid. Each starts from three.js's physical material,
// and most add a little of their own: moss, damp, or a rim of moonlight.

type Shader = WebGLProgramParametersWithUniforms;

const swap = (code: string, part: string, by: string) => code.replace(`#include <${part}>`, by);

/** Passes each point's place and direction in the world on to the fragment shader. */
function addWorld(shader: Shader): void {
  shader.vertexShader = swap(shader.vertexShader, 'common', '#include <common>\nvarying vec3 vWorldAt;\nvarying vec3 vWorldUp;');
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
    vWorldUp = normalize(mat3(modelMatrix) * worldUp);`,
  );
  shader.fragmentShader = swap(shader.fragmentShader, 'common', '#include <common>\nvarying vec3 vWorldAt;\nvarying vec3 vWorldUp;');
}

/** Time in seconds, shared by everything that moves by itself. */
export const clock = { value: 0 };

const noise = { value: null as Texture | null };
const patchy = () => (noise.value ??= patches());

/** Worn stone, mossy on top and darkened to `foot` at ground level. Coloured by vertex or copy. */
export function stoneMaterial(moss = 0.4, foot = 0.35): MeshStandardMaterial {
  const { colour, relief } = rock();
  const material = new MeshStandardMaterial({ map: colour, normalMap: relief, normalScale: new Vector2(1.3, 1.3), vertexColors: true, roughness: 0.62, envMapIntensity: 0.7 });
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
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.085, 0.03) * (0.6 + patchy.g), moss * 0.85);
      // Damp streaks, and no light reaching the very foot.
      wet = smoothstep(0.4, 0.65, patchy.b);
      diffuseColor.rgb *= (1.0 - wet * 0.3) * mix(foot, 1.0, smoothstep(-2.0, 20.0, vWorldAt.y));`,
    );
    code = swap(code, 'roughnessmap_fragment', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor - wet * 0.3, 0.95, moss);');
    shader.fragmentShader = code;
  };
  return material;
}

export function timberMaterial(): MeshStandardMaterial {
  const { colour, relief } = timber();
  const material = new MeshStandardMaterial({ map: colour, normalMap: relief, vertexColors: true, roughness: 0.6, envMapIntensity: 0.6 });
  material.onBeforeCompile = (shader) => {
    addWorld(shader);
    shader.fragmentShader = swap(
      shader.fragmentShader,
      'color_fragment',
      '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.4, 1.0, smoothstep(-2.0, 18.0, vWorldAt.y));',
    );
  };
  return material;
}

/** Pictures of leaves on flat cards. */
export function leafMaterial(kind: 'bough' | 'fern' | 'grass'): MeshStandardMaterial {
  const picture = { bough, fern, grass }[kind]();
  const material = new MeshStandardMaterial({ map: picture, alphaTest: 0.38, side: DoubleSide, roughness: 0.75, envMapIntensity: 0.5 });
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
  return material;
}

/** The living: a little mottled, with true metal where the model says so, and edged with light. */
export function figureMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 1.1 });
  patchy();
  material.onBeforeCompile = livingShader;
  return material;
}

// One function for all, so they share one compiled shader.
function livingShader(shader: Shader): void {
  Object.assign(shader.uniforms, { patchMap: noise });
  addWorld(shader);
  shader.vertexShader = swap(shader.vertexShader, 'common', '#include <common>\nattribute float metal;\nvarying float vMetal;\nvarying vec3 vOwn;');
  shader.vertexShader = swap(shader.vertexShader, 'begin_vertex', '#include <begin_vertex>\nvMetal = metal;\nvOwn = position;');
  let code = shader.fragmentShader;
  code = swap(code, 'common', '#include <common>\nuniform sampler2D patchMap;\nvarying float vMetal;\nvarying vec3 vOwn;');
  code = swap(
    code,
    'color_fragment',
    `#include <color_fragment>
    float mottle = texture2D(patchMap, vOwn.xy / 34.0 + vOwn.z / 41.0).r + texture2D(patchMap, vOwn.zy / 13.0).g - 1.0;
    diffuseColor.rgb *= (0.86 + mottle * 1.1) * mix(0.5, 1.0, smoothstep(0.0, 26.0, vWorldAt.y));`,
  );
  code = swap(code, 'roughnessmap_fragment', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.34, vMetal) - mottle * 0.5;');
  code = swap(code, 'metalnessmap_fragment', 'float metalnessFactor = vMetal * 0.85;');
  code = swap(
    code,
    'emissivemap_fragment',
    `#include <emissivemap_fragment>
    float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += (vec3(0.16, 0.24, 0.38) + diffuseColor.rgb * 0.7) * rim * smoothstep(-0.4, 0.6, vWorldUp.y);`,
  );
  shader.fragmentShader = code;
}

/** Plain iron, for braziers and bands. */
export const iron = () => new MeshStandardMaterial({ color: '#33363b', roughness: 0.45, metalness: 0.8 });

/**
 * The ground: paving on the paths, forest floor elsewhere, mud and water between.
 * `ways` holds how far inside a path each place is in red, and how shaded in green.
 */
export function landMaterial(ways: Texture, origin: Vector2, extent: Vector2): MeshStandardMaterial {
  const [stone, earth] = [paving(), soil()];
  const material = new MeshStandardMaterial({ color: new Color('#ffffff'), roughness: 1, envMapIntensity: 1.7 });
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
    });
    addWorld(shader);
    let code = shader.fragmentShader;
    code = swap(
      code,
      'common',
      `#include <common>
      uniform sampler2D patchMap, ways, stoneColour, stoneRelief, earthColour, earthRelief;
      uniform vec2 waysAt, waysSize;
      uniform float clock;
      vec3 landUp;
      float landRough, landShade, landWater;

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
      vec4 sc = texture2D(stoneColour, at / 235.0);
      vec3 sr = texture2D(stoneRelief, at / 235.0).xyw;
      vec4 ec = texture2D(earthColour, at / 270.0);
      vec3 er = texture2D(earthRelief, at / 270.0).xyw;

      // Paving, broken by mud that fills the low places first.
      float mud = smoothstep(0.5, 0.64, big.g * 0.6 + mid.g * 0.4 - (sc.a - 0.5) * 0.16);
      mud = max(mud, smoothstep(26.0, 2.0, inside + (mid.r - 0.5) * 60.0 - sc.a * 12.0));
      float paved = smoothstep(-8.0, 2.0, inside) * (1.0 - mud);
      vec3 muddy = vec3(0.052, 0.041, 0.031) * (0.55 + ec.a * 1.1);
      vec3 bare = mix(ec.rgb * (0.75 + mid.a * 0.5), muddy, smoothstep(-30.0, 0.0, inside));
      vec3 land = mix(bare, sc.rgb * (0.72 + big.b * 0.6), paved);
      float height = mix(ec.a * 0.7, sc.a, paved);
      vec2 slope = mix(er.xy, sr.xy, paved) * 2.0 - 1.0;
      landRough = mix(mix(er.z, 0.5, smoothstep(-30.0, 0.0, inside)), sr.z * 0.95, paved);

      // Standing water, deepest away from the walls.
      float basin = smoothstep(0.45, 0.56, big.r * 0.55 + mid.b * 0.45) * smoothstep(2.0, 24.0, inside);
      landWater = smoothstep(0.31, 0.47, basin * 1.15 - height * 0.62);
      land = mix(land, vec3(0.085, 0.095, 0.105), landWater * 0.9);
      landRough = mix(landRough, 0.07, landWater);
      vec2 rings = (ripple(at, 34.0) + ripple(at + 19.0, 47.0)) * 0.3;
      slope = mix(slope, rings, landWater);
      landUp = normalize(vec3(slope.x, sqrt(max(0.05, 1.0 - dot(slope, slope))), slope.y));
      landShade = way.g;
      diffuseColor.rgb = land * mix(0.3, 1.0, landShade);`,
    );
    code = swap(code, 'roughnessmap_fragment', 'float roughnessFactor = clamp(landRough, 0.05, 1.0);');
    // Not true to life, but it gives water the mirror look that a still photograph has.
    code = swap(code, 'metalnessmap_fragment', 'float metalnessFactor = landWater * 0.3;');
    code = swap(code, 'normal_fragment_maps', 'normal = normalize((viewMatrix * vec4(landUp, 0.0)).xyz);');
    code = swap(code, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= landShade;\nreflectedLight.indirectSpecular *= landShade;');
    shader.fragmentShader = code;
  };
  return material;
}
