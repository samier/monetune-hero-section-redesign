import {
  AdditiveBlending,
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'

/**
 * The arena behind the box: thousands of blocks that move like an equaliser,
 * lit by the red core. It draws to its own canvas, so the first headline line
 * can sit between the arena and the box.
 */

/** What the box shares with the arena on every frame. */
export type StageFrame = {
  time: number
  width: number
  height: number
  quality: number
  /** Centre of the box in CSS pixels. */
  x: number
  y: number
  /** Brightness of the core, 0 until it ignites. */
  power: number
  heat: number
  burst: number
  open: number
  /** Seconds since the last shockwave. */
  ring: number
  /** Pointer from -1 to 1, and how present it is. */
  pointerX: number
  pointerY: number
  pointerStrength: number
}

const COLUMNS = 108
const FRONT = 13
const BACK = -52
const FOV = 42
const BEAMS = 46

/** Haze and light shafts. Shared, so distant blocks fade into exactly what is behind them. */
const HAZE = /* glsl */ `
  uniform vec2 resolution; uniform vec2 source; uniform float power, heat, time, shade;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 haze(vec2 uv) {
    vec2 d = (uv - source) * resolution / min(resolution.x, resolution.y);
    float r = length(d);
    vec3 c = vec3(0.039);
    c += vec3(0.021, 0.022, 0.026) * smoothstep(0.75, 0.0, abs(uv.y - 0.62)) ;
    c += vec3(0.20, 0.010, 0.028) * exp(-r * 3.4) * min(power, 1.5);
    return c;
  }
  vec3 finish(vec3 c) {
    // Keeps the small print at the bottom readable.
    c = mix(c, vec3(0.039), shade * smoothstep(0.34, 0.02, gl_FragCoord.y / resolution.y));
    return c + (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.016;
  }
`

const SKY_FRAGMENT = /* glsl */ `
  ${HAZE}
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    vec2 d = (uv - source) * resolution / min(resolution.x, resolution.y);
    float r = length(d);
    vec2 dir = d / max(r, 0.001);
    // Shafts of light leaking out between the blocks. Sampled on a circle, so there is no seam.
    float spin = time * (0.05 + heat * 0.05);
    float shafts = noise(dir * 3.2 + spin) * noise(dir * 7.0 - spin * 1.7 + 9.0);
    shafts = smoothstep(0.22, 0.75, shafts);
    float smoke = noise(uv * vec2(3.0, 5.0) + vec2(time * 0.04, -time * 0.02)) * 0.6
      + noise(uv * vec2(8.0, 11.0) - vec2(time * 0.05, 0.0)) * 0.4;
    vec3 c = haze(uv);
    c += vec3(0.50, 0.035, 0.075) * shafts * exp(-r * 2.5) * min(power, 1.6) * (0.45 + smoke * 0.8) * (0.8 + heat * 0.7);
    c += vec3(0.030, 0.008, 0.011) * smoke * power * exp(-r * 1.2);
    gl_FragColor = vec4(finish(c), 1.0);
  }
`

const BLOCK_VERTEX = /* glsl */ `
  attribute vec4 cell; // x, z, random, lit
  uniform float time, open, ring, rise; uniform vec3 touch;
  varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vTall; varying float vLit; varying float vRing; varying float vTouch;
  float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  void main() {
    vec2 at = cell.xy;
    float r = length(at * vec2(0.85, 1.0));
    float angle = atan(at.x, -at.y);
    // Seats rise around the stage and stay low towards the viewer.
    float bowl = smoothstep(7.0, 30.0, r) * smoothstep(9.0, -9.0, at.y);
    // Each slice of the arena is one band of the equaliser.
    float band = floor(angle * 13.0);
    float level = n1(band * 3.7 + time * (0.7 + h1(band) * 0.9));
    float beat = n1(cell.z * 60.0 + time * 0.8);
    float tall = 0.35 + cell.z * 0.5 + bowl * (3.5 + level * 11.0 + beat * 2.0 + cell.z * 1.5);
    tall += (0.4 + bowl * 1.2) * sin(r * 0.55 - time * 1.5) * 0.45;
    float front = ring * 26.0;
    vRing = exp(-pow((r - front) / 1.9, 2.0)) * exp(-ring * 1.15);
    vTouch = exp(-dot(at - touch.xy, at - touch.xy) / 14.0) * touch.z;
    tall += vRing * 2.6 + vTouch * 1.5;
    float arrive = smoothstep(0.0, 1.0, (rise * 62.0 - r) / 12.0);
    tall = max(0.05, tall * arrive);
    vec3 p = position;
    p.y = (p.y + 0.5) * tall;
    p.xz = p.xz * 0.9 + at;
    vWorld = p; vNormal = normal; vUv = uv; vTall = tall; vLit = cell.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`

const BLOCK_FRAGMENT = /* glsl */ `
  ${HAZE}
  uniform vec3 lamp; uniform float found, open;
  varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vTall; varying float vLit; varying float vRing; varying float vTouch;
  void main() {
    vec3 n = vNormal;
    vec3 eye = normalize(cameraPosition - vWorld);
    vec3 toLamp = lamp - vWorld;
    float reach = length(toLamp);
    toLamp /= reach;
    float top = step(0.5, n.y);
    // Distance to the nearest edge of this face, in world units, for a thin bevel line.
    vec2 side = min(vUv, 1.0 - vUv) * vec2(0.9, mix(vTall, 0.9, top));
    float px = fwidth(vWorld.x) + fwidth(vWorld.y) + fwidth(vWorld.z);
    float nearEdge = top > 0.5 ? min(side.x, side.y) : (1.0 - vUv.y) * vTall;
    float edge = (1.0 - smoothstep(0.02, 0.05 + px, nearEdge)) * min(1.0, 0.07 / max(px, 0.001));
    float depth = top > 0.5 ? 1.0 : exp(-(1.0 - vUv.y) * vTall * 0.5);

    float fall = min(power, 1.7) * 26.0 / (18.0 + reach * reach * 0.5) * (1.0 - open * 0.5);
    float lambert = max(dot(n, toLamp), 0.0);
    float gloss = pow(max(dot(n, normalize(toLamp + eye)), 0.0), 26.0);
    vec3 red = vec3(0.85, 0.05, 0.13);

    // A cool light high above separates the rows, the red core does the rest.
    float sky = 0.25 + 0.75 * smoothstep(0.5, 12.0, vWorld.y);
    vec3 c = vec3(0.026, 0.026, 0.029) + vec3(0.050, 0.053, 0.062) * top * sky;
    c += vec3(0.026, 0.027, 0.032) * max(n.x * -sign(vWorld.x), 0.0) * sky;
    c += red * fall * (lambert * 0.42 + gloss * 1.0) * depth;
    c += edge * (vec3(0.17, 0.175, 0.20) * sky + red * fall * 0.22);
    c *= 0.45 + 0.55 * depth;
    c += (edge * 0.5 + top * 0.10) * vTouch * vec3(0.42, 0.43, 0.48);
    c += red * vRing * (0.25 + top * 0.7 + edge) ;
    float lit = vLit * (0.25 + found * 0.75) * min(1.0, power);
    c += vec3(0.86, 0.06, 0.14) * lit * (top * 0.95 + (1.0 - top) * exp(-(1.0 - vUv.y) * vTall * 1.6) * 0.7);

    float away = length(cameraPosition - vWorld);
    vec2 uv = gl_FragCoord.xy / resolution;
    c = mix(c, haze(uv), smoothstep(30.0, 78.0, away));
    gl_FragColor = vec4(finish(c), 1.0);
  }
`

const BEAM_VERTEX = /* glsl */ `
  attribute vec3 cell; uniform float time, found; varying vec2 vUv; varying float vGlow;
  void main() {
    float up = smoothstep(cell.z * 0.5, cell.z * 0.5 + 0.5, found);
    vec3 p = vec3(position.x * 0.5 + cell.x, (position.y + 0.5) * 30.0 * up, cell.y);
    vUv = uv; vGlow = up * (0.75 + 0.25 * sin(time * 2.0 + cell.z * 40.0));
    vec4 view = viewMatrix * vec4(p, 1.0);
    vGlow *= 1.0 - smoothstep(34.0, 76.0, -view.z);
    gl_Position = projectionMatrix * view;
  }
`
const BEAM_FRAGMENT = /* glsl */ `
  varying vec2 vUv; varying float vGlow;
  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float a = (pow(across, 2.0) * 0.35 + smoothstep(0.75, 1.0, across) * 0.5) * pow(1.0 - vUv.y, 1.6) * vGlow;
    gl_FragColor = vec4(vec3(1.0, 0.13, 0.22) * a, a);
  }
`

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (value: number) => Math.min(1, Math.max(0, value))

export class StageField {
  readonly canvas = document.createElement('canvas')
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.5, 160)
  private readonly target = new Vector3()
  private readonly ray = new Vector3()
  private sizeKey = ''
  private readonly uniforms = {
    resolution: { value: new Vector2(1, 1) },
    source: { value: new Vector2(0.5, 0.5) },
    lamp: { value: new Vector3(0, 5, 0) },
    touch: { value: new Vector3() },
    power: { value: 0 },
    heat: { value: 0 },
    found: { value: 0 },
    time: { value: 0 },
    open: { value: 0 },
    ring: { value: 9 },
    rise: { value: 1 },
    shade: { value: 1 },
  }

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor('#0a0a0a', 1)
    this.addSky()
    const lit = this.addBlocks()
    this.addBeams(lit)
  }

  render(frame: StageFrame) {
    const { uniforms: u, camera } = this
    const { width, height, time, open } = frame
    // The arena is soft and dark, so it never needs the full pixel density.
    const ratio = Math.min(frame.quality, 1.5)
    const key = `${width}|${height}|${ratio}`
    if (key !== this.sizeKey) {
      this.sizeKey = key
      this.renderer.setPixelRatio(ratio)
      this.renderer.setSize(width, height, false)
      this.renderer.getDrawingBufferSize(u.resolution.value)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    // Scrolling lifts the camera and moves it in over the stage.
    const lift = ease(clamp(open))
    const { pointerX, pointerY } = frame
    camera.position.set(pointerX * 1.6 + Math.sin(time * 0.13) * 0.5, 6.2 + lift * 1.6 + pointerY * 0.7, 23 - lift * 7)
    camera.lookAt(this.target.set(pointerX * -0.6, 5 + lift * 0.4, 0))
    camera.updateMatrixWorld()

    u.source.value.set(frame.x / width, 1 - frame.y / height)
    this.onPlane((frame.x / width) * 2 - 1, 1 - (frame.y / height) * 2, 'z', 0, u.lamp.value)
    u.lamp.value.y = Math.max(3, u.lamp.value.y)
    this.onPlane(pointerX, pointerY, 'y', 1.5, this.target)
    u.touch.value.set(this.target.x, this.target.z, frame.pointerStrength * (1 - lift * 0.6))

    u.power.value = frame.power
    u.heat.value = frame.heat
    u.found.value = clamp(Math.max(frame.burst, (open - 0.45) * 2))
    u.time.value = time
    u.open.value = open
    u.ring.value = frame.ring
    u.rise.value = clamp(time / 2.3)
    u.shade.value = 0.8 - lift * 0.1
    this.renderer.render(this.scene, camera)
  }

  dispose() {
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.geometry.dispose()
      object.material.dispose()
    })
    this.renderer.dispose()
    this.canvas.remove()
  }

  /** Where a screen position lands on a flat plane in the arena. */
  private onPlane(x: number, y: number, axis: 'y' | 'z', at: number, out: Vector3) {
    const { camera, ray } = this
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
    // Rays that point away from the plane are sent far off instead of behind the camera.
    const distance = (at - camera.position[axis]) / ray[axis]
    out.copy(camera.position).addScaledVector(ray, distance > 0 ? Math.min(distance, 120) : 120)
  }

  private add(geometry: InstancedBufferGeometry | PlaneGeometry, material: ShaderMaterial, order: number) {
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    this.scene.add(mesh)
  }

  private addSky() {
    this.add(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: SKY_FRAGMENT,
        depthTest: false,
        depthWrite: false,
      }),
      -1,
    )
  }

  /** Returns the cells that glow: the royalties waiting to be found. */
  private addBlocks() {
    const cells: number[] = []
    const lit: [number, number][] = []
    let seed = 1
    const next = () => MathUtils.seededRandom(seed++ * 7919)
    // Front rows first, so hidden blocks behind them are skipped by the depth test.
    for (let z = FRONT; z >= BACK; z--) {
      for (let i = 0; i < COLUMNS; i++) {
        const x = i - (COLUMNS - 1) / 2
        // Skip what no screen shape can see.
        if (Math.abs(x) > 9 + (24 - z) * 0.95) continue
        const glows = lit.length < BEAMS && z < 3 && z > -40 && Math.hypot(x, z) > 7 && next() < 0.016
        if (glows) lit.push([x, z])
        cells.push(x, z, next(), glows ? 1 : 0)
      }
    }
    const geometry = instanced(new BoxGeometry(1, 1, 1))
    geometry.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(cells), 4))
    geometry.instanceCount = cells.length / 4
    this.add(
      geometry,
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader: BLOCK_VERTEX, fragmentShader: BLOCK_FRAGMENT }),
      0,
    )
    return lit
  }

  private addBeams(lit: [number, number][]) {
    const geometry = instanced(new PlaneGeometry(1, 1))
    const cells = lit.flatMap(([x, z], index) => [x, z, MathUtils.seededRandom(index * 31 + 5)])
    geometry.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(cells), 3))
    geometry.instanceCount = lit.length
    this.add(
      geometry,
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
      1,
    )
  }
}

function instanced(source: BoxGeometry | PlaneGeometry) {
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(source.index)
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, source.getAttribute(name))
  return geometry
}
