import { DepthTexture, HalfFloatType, NoBlending, PerspectiveCamera, RedFormat, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

// What happens to the picture after the world is drawn: soft shade gathers in
// corners and under things, then it is exposed and coloured like film.

const vertexShader = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Stephen Hill's fit of the film curve used in cinema. */
export const FILM = `
        vec3 film(vec3 c) {
          c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
          c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
          return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
        }
`;

/** A picture with room for bright light, smooth edges, and how far away everything is. */
export const canvasFor = () =>
  new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2, depthTexture: new DepthTexture(1, 1, UnsignedIntType) });

const FROM_DEPTH = `
  uniform sampler2D depthMap;
  uniform vec2 lens, reach;
  float awayAt(vec2 uv) {
    float d = texture2D(depthMap, uv).x;
    return reach.x * reach.y / (reach.y - d * (reach.y - reach.x));
  }
  vec3 placeAt(vec2 uv) {
    float away = awayAt(uv);
    return vec3((uv * 2.0 - 1.0) * lens * away, -away);
  }`;

/** Darkens places that open sky cannot reach, judged from the distances in the picture. */
export class ShadePass extends Pass {
  private readonly small = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, format: RedFormat, depthBuffer: false });
  private readonly shared = { depthMap: { value: null as unknown }, lens: { value: new Vector2() }, reach: { value: new Vector2() }, size: { value: new Vector2() } };
  private readonly gather = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: this.shared,
      vertexShader,
      blending: NoBlending,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec2 size;
        ${FROM_DEPTH}
        void main() {
          vec2 dot1 = 1.0 / size;
          vec3 p = placeAt(vUv);
          // The way the surface faces, from whichever neighbours are nearest in depth.
          vec3 l = p - placeAt(vUv - vec2(dot1.x, 0.0)), r = placeAt(vUv + vec2(dot1.x, 0.0)) - p;
          vec3 d = p - placeAt(vUv - vec2(0.0, dot1.y)), u = placeAt(vUv + vec2(0.0, dot1.y)) - p;
          vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
          vec2 cell = mod(gl_FragCoord.xy, 4.0);
          float turn = fract(52.9829189 * fract(dot(cell, vec2(0.06711056, 0.00583715)) + 0.31 * cell.y)) * 6.2832;
          const float FAR = 30.0;
          vec2 scale = FAR / (-p.z * lens * 2.0);
          float dark = 0.0;
          for (int i = 0; i < 18; i++) {
            float t = (float(i) + 0.5) / 18.0;
            float a = turn + float(i) * 2.39996;
            vec3 v = placeAt(vUv + vec2(cos(a), sin(a)) * scale * t * t) - p;
            float vv = dot(v, v);
            float near = max(0.0, 1.0 - vv / (FAR * FAR));
            dark += near * near * max(0.0, dot(v, n) - 0.35) / (sqrt(vv) + 0.6);
          }
          gl_FragColor = vec4(clamp(1.0 - dark / 18.0 * 3.4, 0.0, 1.0));
        }`,
    }),
  );
  private readonly picture = { value: null as unknown };
  private readonly shade = { value: this.small.texture };
  private readonly lay = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: { ...this.shared, picture: this.picture, shade: this.shade },
      vertexShader,
      blending: NoBlending,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D picture, shade;
        uniform vec2 size;
        ${FROM_DEPTH}
        void main() {
          vec4 colour = texture2D(picture, vUv);
          float here = awayAt(vUv), sum = 0.0, weight = 0.0;
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
            vec2 at = vUv + (vec2(x, y) - 1.5) / size;
            float w = exp(-abs(awayAt(at) - here) * 0.35) + 0.001;
            sum += texture2D(shade, at).r * w;
            weight += w;
          }
          float light = sum / weight;
          // Fire and spells shine through it.
          light = mix(light, 1.0, smoothstep(0.7, 1.8, max(colour.r, max(colour.g, colour.b))));
          colour.rgb *= mix(pow(vec3(light), vec3(1.0, 1.06, 1.1)), vec3(1.0), 0.06);
          gl_FragColor = colour;
        }`,
    }),
  );

  constructor(private readonly camera: PerspectiveCamera) {
    super();
  }

  override setSize(w: number, h: number): void {
    this.small.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.shared.size.value.set(Math.ceil(w / 2), Math.ceil(h / 2));
  }

  override render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget): void {
    const { camera } = this;
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    this.shared.lens.value.set(tall * camera.aspect, tall);
    this.shared.reach.value.set(camera.near, camera.far);
    this.shared.depthMap.value = read.depthTexture;
    gl.setRenderTarget(this.small);
    this.gather.render(gl);
    this.picture.value = read.texture;
    gl.setRenderTarget(this.renderToScreen ? null : write);
    this.lay.render(gl);
  }
}

/** Exposes the picture for the screen: cold shadows, warm lights, little colour in between. */
export class FilmPass extends Pass {
  private readonly picture = { value: null as unknown };
  private readonly size = { value: new Vector2(1, 1) };
  private readonly time = { value: 0 };
  private readonly quad = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: { picture: this.picture, size: this.size, time: this.time },
      vertexShader,
      blending: NoBlending,
      toneMapped: false,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D picture;
        uniform vec2 size;
        uniform float time;
        ${FILM}
        float bright(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        void main() {
          vec2 d = 1.0 / size;
          vec3 c = texture2D(picture, vUv).rgb;
          // A little sharper than the eye expects, as a good lens would be.
          vec3 round = (texture2D(picture, vUv + vec2(d.x, 0.0)).rgb + texture2D(picture, vUv - vec2(d.x, 0.0)).rgb
            + texture2D(picture, vUv + vec2(0.0, d.y)).rgb + texture2D(picture, vUv - vec2(0.0, d.y)).rgb) * 0.25;
          c = max(c + clamp((c - round) * 0.55, -0.06, 0.06), c * 0.4);
          c = film(c * EXPOSURE);
          float l = bright(c);
          c = mix(vec3(l), c, 0.9);
          // Greens and browns lose a third of their colour, and greens turn to damp teal. Fire, blood and spells keep theirs.
          float most = max(c.r, max(c.g, c.b)) + 0.0001;
          float earthy = smoothstep(0.04, 0.3, (min(c.r, c.g) - c.b) / most) * (1.0 - smoothstep(0.3, 0.6, l)) * smoothstep(0.3, 0.55, c.g / most);
          c = mix(c, vec3(l), 0.36 * earthy);
          float green = smoothstep(0.0, 0.2, (c.g - max(c.r, c.b)) / most) * (1.0 - smoothstep(0.25, 0.5, l));
          c = mix(c, vec3(c.g * 0.72, c.g * 0.92, c.g * 0.84), green * 0.7);
          // Shadows lean to slate, and lights to candle.
          c = mix(c * vec3(0.9, 1.0, 1.1), c * vec3(1.02, 1.0, 0.95), smoothstep(0.04, 0.5, l));
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
          vec2 out2 = (vUv - vec2(0.5, 0.53)) * vec2(1.0, 0.92);
          c *= mix(1.0, 0.34, smoothstep(0.4, 0.85, length(out2)));
          c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          float grain = fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
          gl_FragColor = vec4(c + grain * 0.022, 1.0);
        }`.replace('EXPOSURE', '3.5'),
    }),
  );

  override setSize(w: number, h: number): void {
    this.size.value.set(w, h);
  }

  override render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget, dt: number): void {
    this.time.value = (this.time.value + (dt || 0.017)) % 10;
    this.picture.value = read.texture;
    gl.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(gl);
  }
}
