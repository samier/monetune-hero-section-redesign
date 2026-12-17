import {
  AdditiveBlending,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Texture,
  type WebGLRenderer,
} from 'three'

/**
 * Bloom that keeps the canvas transparent, so page text can sit behind the
 * box and still be covered by it. Three's own bloom pass does not keep alpha.
 */

const LEVELS = 5

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
const DOWN = /* glsl */ `
  uniform sampler2D map; uniform vec2 texel; uniform float threshold; varying vec2 vUv;
  vec3 pick(vec2 uv) { return min(texture2D(map, uv).rgb, vec3(4.0)); }
  void main() {
    vec3 c = pick(vUv) * 4.0;
    c += pick(vUv + texel * vec2(1.0, 1.0)) + pick(vUv + texel * vec2(-1.0, 1.0));
    c += pick(vUv + texel * vec2(1.0, -1.0)) + pick(vUv + texel * vec2(-1.0, -1.0));
    c /= 8.0;
    // Coloured light blooms, white artwork and reflections stay crisp.
    float level = max(c.r, max(c.g, c.b)) - 0.8 * min(c.r, min(c.g, c.b));
    c *= threshold > 0.0 ? smoothstep(threshold, threshold + 0.6, level) : 1.0;
    gl_FragColor = vec4(c, 1.0);
  }
`
const UP = /* glsl */ `
  uniform sampler2D map; uniform vec2 texel; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv + texel * vec2(-2.0, 0.0)).rgb + texture2D(map, vUv + texel * vec2(2.0, 0.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(0.0, -2.0)).rgb + texture2D(map, vUv + texel * vec2(0.0, 2.0)).rgb;
    c += (texture2D(map, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(map, vUv + texel).rgb) * 2.0;
    c += (texture2D(map, vUv + texel * vec2(1.0, -1.0)).rgb + texture2D(map, vUv - texel).rgb) * 2.0;
    gl_FragColor = vec4(c / 12.0, 1.0);
  }
`
const COMPOSITE = /* glsl */ `
  uniform sampler2D map; uniform sampler2D glow; uniform float strength; uniform float time; varying vec2 vUv;
  vec3 toSrgb(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
  // Compresses by brightness, not per channel, so hot red stays red.
  vec3 rolloff(vec3 c) {
    float m = max(c.r, max(c.g, c.b));
    if (m < 0.6) return c;
    float target = 0.6 + 0.4 * (1.0 - exp(-(m - 0.6) / 0.4));
    return mix(c * target / m, vec3(target), smoothstep(2.0, 9.0, m) * 0.25);
  }
  float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
  void main() {
    vec4 scene = texture2D(map, vUv);
    vec3 light = texture2D(glow, vUv).rgb * strength;
    vec3 c = toSrgb(rolloff(scene.rgb + light));
    vec3 halo = toSrgb(rolloff(light));
    float alpha = clamp(max(scene.a, max(halo.r, max(halo.g, halo.b))), 0.0, 1.0);
    // Fine grain hides banding in the dark falloff.
    c += (noise(gl_FragCoord.xy) - 0.5) * 0.022 * alpha;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), alpha);
  }
`

const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, additive = false) =>
  new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: additive ? AdditiveBlending : NoBlending,
  })

const target = (samples = 0) =>
  new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: samples > 0,
    samples,
  })

export class GlowPipeline {
  strength = 0.5
  private readonly renderer: WebGLRenderer
  private readonly base = target(4)
  private readonly mips = Array.from({ length: LEVELS }, () => target())
  private readonly down = pass(DOWN, {
    map: { value: null },
    texel: { value: new Vector2() },
    threshold: { value: 0 },
  })
  private readonly up = pass(UP, { map: { value: null }, texel: { value: new Vector2() } }, true)
  private readonly composite = pass(COMPOSITE, {
    map: { value: null },
    glow: { value: null },
    strength: { value: 0 },
    time: { value: 0 },
  })
  private readonly quad = new Mesh(new PlaneGeometry(2, 2))
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  resize(width: number, height: number) {
    this.base.setSize(width, height)
    this.mips.forEach((mip, level) => {
      const scale = 2 ** (level + 1)
      mip.setSize(Math.max(2, Math.round(width / scale)), Math.max(2, Math.round(height / scale)))
    })
  }

  render(scene: Scene, camera: Camera, time: number) {
    const { renderer, mips } = this
    renderer.autoClear = true
    renderer.setRenderTarget(this.base)
    renderer.render(scene, camera)

    let source = this.base
    mips.forEach((mip, level) => {
      this.down.uniforms.threshold.value = level === 0 ? 0.55 : 0
      this.run(this.down, source, mip)
      source = mip
    })
    renderer.autoClear = false
    for (let level = LEVELS - 1; level > 0; level--) this.run(this.up, mips[level], mips[level - 1])
    renderer.autoClear = true

    this.composite.uniforms.glow.value = mips[0].texture
    this.composite.uniforms.strength.value = this.strength
    this.composite.uniforms.time.value = time % 10
    this.run(this.composite, this.base, null)
  }

  dispose() {
    this.base.dispose()
    this.mips.forEach((mip) => mip.dispose())
    for (const material of [this.down, this.up, this.composite]) material.dispose()
    this.quad.geometry.dispose()
  }

  private run(material: ShaderMaterial, from: WebGLRenderTarget, to: WebGLRenderTarget | null) {
    material.uniforms.map.value = from.texture as Texture
    const texel = material.uniforms.texel?.value as Vector2 | undefined
    texel?.set(0.5 / from.width, 0.5 / from.height)
    this.quad.material = material
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.scene, this.camera)
  }
}
