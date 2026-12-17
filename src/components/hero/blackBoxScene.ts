import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Logo } from './data'
import { GlowPipeline } from './glowPipeline'
import type { StageFrame } from './stageField'

/**
 * The black box: a shell of dark blocks around the red Monetunes cube.
 * It keeps turning its own layers like a puzzle, parts under the pointer,
 * and comes apart as `open` goes from 0 to 1.
 * Plain Three.js with no React, loaded on demand.
 */

export type BoxMode = 'idle' | 'searching' | 'done'
/** Where the box sits inside the canvas, in CSS pixels. */
export type BoxSlot = { x: number; y: number; size: number }

type Options = {
  logos: Logo[]
  mark: string
  still: boolean
  /** Called after each drawn frame, so the arena behind stays in step. */
  onFrame?: (frame: StageFrame) => void
}

const GRID = 5
const HALF = (GRID - 1) / 2
const BLOCK = 0.94
const CORE = 2.5
/** Rough on-screen diameter of the box in world units. */
const DIAMETER = 7.9
const RED = '#d81a37'
/** Height of the fixed site header, in CSS pixels. */
const HEADER = 64
const INTRO_SECONDS = 2.1
const FOV = 26

/** Logo positions once open: x and y from -1 to 1 across the canvas, then depth. */
const WIDE_LAYOUT = [
  [-0.79, 0.5, 0], [0.8, 0.46, 0.4], [-0.47, 0.64, -1], [0.49, 0.62, 0.6], [-0.57, 0.16, 1],
  [0.6, 0.1, -0.6], [-0.88, 0.02, -1], [0.89, -0.06, 0.8], [-0.31, 0.3, 0.4], [0.31, 0.24, 1],
  [-0.15, 0.71, 0.2], [0.17, 0.69, -0.8], [-0.4, -0.16, -0.4], [0.4, -0.2, 0.2], [-0.72, -0.36, 0.6],
  [0.72, -0.4, -0.2], [-0.85, -0.7, 0],
]
const TALL_LAYOUT = [
  [-0.66, 0.68, 0], [0.64, 0.7, 0.3], [0, 0.74, -0.3], [-0.72, 0.4, 0.4], [0.72, 0.42, -0.2],
  [-0.7, 0.1, -0.2], [0.72, 0.12, 0.4], [-0.64, -0.18, 0.2], [0.62, -0.16, -0.2], [0, -0.27, 0.2],
]

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const easeOut = (t: number) => 1 - (1 - t) ** 4
const random = MathUtils.seededRandom

type Block = {
  home: Vector3
  turn: Quaternion
  logo: number
  scatter: Vector3
  scatterTurn: Quaternion
  away: Vector3
  awayScale: number
  delay: number
  out: number
  velocity: number
}

type Turn = { axis: 'x' | 'y' | 'z'; layer: number; depth: number; sign: number; age: number; length: number }

export class BlackBoxScene {
  readonly canvas = document.createElement('canvas')
  private readonly renderer: WebGLRenderer
  private readonly glow: GlowPipeline
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly box = new Group()
  private readonly blocks: Block[] = []
  private readonly blockMesh: InstancedMesh
  private readonly logoMeshes: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private readonly core: Mesh<RoundedBoxGeometry, MeshStandardMaterial[]>
  private readonly coreLight = new PointLight('#ff1226', 0, 0, 1.7)
  private readonly embers: Points<BufferGeometry, ShaderMaterial>
  private readonly still: boolean
  private readonly onFrame?: (frame: StageFrame) => void

  private width = 1
  private height = 1
  private slot: BoxSlot = { x: 0, y: 0, size: 1 }
  private unit = 100
  private quality = Math.min(window.devicePixelRatio || 1, 1.75)
  private slowFrames = 0
  private frame = 0
  private last = 0
  private time = 0

  private mode: BoxMode = 'idle'
  private openTarget = 0
  private open = 0
  private burst = 0
  private heat = 0
  private wave = 99
  private ring = 99
  private turnState: Turn | null = null
  private turnCount = 0
  private turnWait = INTRO_SECONDS + 0.2

  private yaw = 0.72
  private pitch = 0.5
  private spin = 0.16
  private pitchOffset = 0
  private dragging = false
  private readonly pointer = { x: 0, y: 0, strength: 0, target: 0, lookX: 0, lookY: 0 }

  constructor({ logos, mark, still, onFrame }: Options) {
    this.still = still
    this.onFrame = onFrame
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(0x000000, 0)
    this.glow = new GlowPipeline(this.renderer)
    this.scene.environment = this.buildStudio()
    this.scene.add(this.box)
    this.addLights()
    this.buildBlocks(logos)

    this.blockMesh = new InstancedMesh(
      new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 4, 0.085),
      new MeshPhysicalMaterial({
        color: '#0c0c0d',
        roughness: 0.34,
        metalness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1,
      }),
      this.blocks.length,
    )
    this.blockMesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.blockMesh.frustumCulled = false
    this.box.add(this.blockMesh)

    this.addLogos(logos)
    this.core = this.buildCore(mark)
    this.box.add(this.core, this.coreLight)
    this.embers = this.buildEmbers()
    this.box.add(this.embers)
  }

  resize(width: number, height: number, slot: BoxSlot) {
    this.width = width
    this.height = height
    this.setSlot(slot)
    this.applyQuality()
    if (this.still) this.renderOnce()
    // Redraw if paused off screen, without using up the entrance before it has played.
    else if (!this.frame && this.time > 0) this.update(0)
  }

  /** Moves the closed box, e.g. while the layout makes room for the next step. */
  setSlot(slot: BoxSlot) {
    this.slot = slot
    this.unit = slot.size / DIAMETER
    this.camera.aspect = this.width / this.height
    this.camera.position.z = this.height / (2 * Math.tan((FOV * Math.PI) / 360) * this.unit)
    this.camera.updateProjectionMatrix()
  }

  start() {
    if (this.still) return this.renderOnce()
    if (this.frame) return
    this.last = performance.now()
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick)
      const delta = now - this.last
      this.last = now
      this.watchSpeed(delta)
      this.update(Math.min(delta, 50) / 1000)
    }
    this.frame = requestAnimationFrame(tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  setMode(mode: BoxMode) {
    this.mode = mode
    if (mode === 'idle') return
    this.turnWait = 0
    this.ring = 0
  }

  setOpen(open: number) {
    this.openTarget = open
  }

  /** Sends a wave up through the layers, e.g. when an artist is hovered. */
  pulse() {
    this.wave = -HALF - 1
    if (this.ring > 0.25) this.ring = 0
    this.heat = Math.min(1.4, this.heat + 0.5)
  }

  point(x: number, y: number) {
    this.pointer.x = (x / this.width) * 2 - 1
    this.pointer.y = 1 - (y / this.height) * 2
    this.pointer.target = 1
  }

  leave() {
    this.pointer.target = 0
  }

  grab(active: boolean) {
    this.dragging = active
    if (active) this.ring = 0
  }

  drag(dx: number, dy: number) {
    this.yaw += dx * 0.007
    this.pitchOffset = Math.max(-0.9, Math.min(0.9, this.pitchOffset + dy * 0.005))
    this.spin = Math.max(-7, Math.min(7, dx * 0.4))
  }

  dispose() {
    this.stop()
    this.glow.dispose()
    this.scene.environment?.dispose()
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh || object instanceof Points)) return
      object.geometry.dispose()
      for (const material of [object.material].flat()) {
        material.map?.dispose()
        material.dispose()
      }
    })
    this.renderer.dispose()
    this.canvas.remove()
  }

  // ---- Building -----------------------------------------------------------

  /** Soft boxes in a dark room, baked into the reflections on the blocks. */
  private buildStudio() {
    const room = new Scene()
    const geometry = new BoxGeometry()
    const panel = (color: string, power: number, position: number[], scale: number[]) => {
      const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }))
      mesh.position.fromArray(position)
      mesh.scale.fromArray(scale)
      mesh.lookAt(0, 0, 0)
      room.add(mesh)
    }
    const walls = new Mesh(geometry, new MeshBasicMaterial({ color: '#050506', side: BackSide }))
    walls.scale.setScalar(40)
    room.add(walls)
    panel('#ffffff', 6, [0, 13, 3], [13, 3.4, 0.2])
    panel('#dfe6ff', 6, [-13, 3, 5], [2.2, 14, 0.2])
    panel('#ffffff', 4, [13, 5, -3], [1.6, 12, 0.2])
    panel(RED, 5, [3, -13, 4], [11, 3, 0.2])
    const generator = new PMREMGenerator(this.renderer)
    const texture = generator.fromScene(room, 0.015).texture
    generator.dispose()
    geometry.dispose()
    return texture
  }

  private addLights() {
    const key = new DirectionalLight('#ffffff', 1.5)
    key.position.set(-5, 8, 6)
    const rim = new DirectionalLight('#ffffff', 1)
    rim.position.set(7, 4, -6)
    this.scene.add(key, rim)
  }

  private buildBlocks(logos: Logo[]) {
    const faces = [
      new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0),
      new Vector3(-1, 0, 0), new Vector3(0, 0, -1), new Vector3(0, -1, 0),
    ]
    const forward = new Vector3(0, 0, 1)
    // Cells on each face that carry a logo, spread so no two touch.
    const cells = [[-1, 1], [1, 0], [0, -1]]
    const logoAt = new Map<string, { logo: number; face: Vector3 }>()
    logos.forEach((_, index) => {
      const face = faces[index % faces.length]
      const [a, b] = cells[Math.floor(index / faces.length) % cells.length]
      const cell = face.clone().multiplyScalar(HALF)
      const free = (['x', 'y', 'z'] as const).filter((axis) => face[axis] === 0)
      cell[free[0]] = a
      cell[free[1]] = b
      logoAt.set(cell.toArray().join(), { logo: index, face })
    })

    let seed = 1
    const next = () => random(seed++ * 7919)
    for (let x = -HALF; x <= HALF; x++)
      for (let y = -HALF; y <= HALF; y++)
        for (let z = -HALF; z <= HALF; z++) {
          if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < HALF) continue
          const home = new Vector3(x, y, z)
          const carried = logoAt.get(home.toArray().map((value) => value + 0).join())
          const direction = home.clone().normalize()
          const jitter = new Vector3(next() - 0.5, next() - 0.5, next() - 0.5)
          this.blocks.push({
            home,
            turn: carried ? new Quaternion().setFromUnitVectors(forward, carried.face) : new Quaternion(),
            logo: carried ? carried.logo : -1,
            scatter: direction.clone().add(jitter).normalize().multiplyScalar(9 + next() * 12),
            scatterTurn: new Quaternion(next() - 0.5, next() - 0.5, next() - 0.5, next() - 0.5).normalize(),
            away: direction.clone().addScaledVector(jitter, 0.8).normalize().multiplyScalar(13 + next() * 10),
            awayScale: 0.25 + next() * 0.45,
            delay: next(),
            out: 0,
            velocity: 0,
          })
        }
  }

  private addLogos(logos: Logo[]) {
    const plane = new PlaneGeometry(0.66, 0.66)
    logos.forEach((logo) => {
      const texture = this.paint(logo.src, (ctx, image, size) => {
        const scale = Math.min(size / image.width, size / image.height)
        const w = image.width * scale
        const h = image.height * scale
        ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h)
        if (logo.tint === false) return
        ctx.globalCompositeOperation = 'source-in'
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, size, size)
      })
      const mesh = new Mesh(
        plane,
        new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 }),
      )
      mesh.matrixAutoUpdate = false
      mesh.frustumCulled = false
      this.logoMeshes.push(mesh)
      this.box.add(mesh)
    })
  }

  /** Monetunes' red logo tile, as a cube. */
  private buildCore(mark: string) {
    const texture = this.paint(mark, (ctx, image, size) => {
      const inset = size * 0.2
      ctx.drawImage(image, inset, inset, size - inset * 2, size - inset * 2)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, size, size)
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = RED
      ctx.fillRect(0, 0, size, size)
    }, 512)
    const material = new MeshStandardMaterial({
      color: '#000000',
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: 1,
      roughness: 0.5,
    })
    const core = new Mesh(new RoundedBoxGeometry(CORE, CORE, CORE, 5, 0.2), Array(6).fill(material))
    return core as Mesh<RoundedBoxGeometry, MeshStandardMaterial[]>
  }

  private paint(
    src: string,
    draw: (ctx: CanvasRenderingContext2D, image: HTMLImageElement, size: number) => void,
    size = 256,
  ) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    const image = new Image()
    image.onload = () => {
      draw(canvas.getContext('2d')!, image, size)
      texture.needsUpdate = true
      if (this.still) this.renderOnce()
    }
    image.src = src
    return texture
  }

  private buildEmbers() {
    const count = 1400
    const direction = new Float32Array(count * 3)
    const seed = new Float32Array(count * 3)
    const v = new Vector3()
    for (let i = 0; i < count; i++) {
      v.set(random(i * 3 + 11) - 0.5, random(i * 3 + 5011) - 0.5, random(i * 3 + 9011) - 0.5).normalize()
      v.toArray(direction, i * 3)
      for (let k = 0; k < 3; k++) seed[i * 3 + k] = random(i * 3 + k + 20011)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(direction, 3))
    geometry.setAttribute('seed', new BufferAttribute(seed, 3))
    const points = new Points(
      geometry,
      new ShaderMaterial({
        uniforms: { time: { value: 0 }, flow: { value: 0 }, size: { value: 1 }, reach: { value: 8 } },
        vertexShader: /* glsl */ `
          attribute vec3 seed; uniform float time, flow, size, reach; varying float vAlpha; varying float vHot;
          void main() {
            float life = fract(seed.x + time * (0.05 + seed.y * 0.09));
            float r = 1.6 + life * reach;
            float a = life * (1.5 + seed.z * 2.0);
            vec3 p = position * r;
            p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
            p.y += sin(time * 0.6 + seed.z * 20.0) * 0.25 * life;
            vAlpha = smoothstep(0.0, 0.12, life) * pow(1.0 - life, 1.5) * step(seed.z, flow);
            vHot = 1.0 - life;
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            gl_PointSize = size * (0.5 + seed.y * 1.4);
          }`,
        fragmentShader: /* glsl */ `
          varying float vAlpha; varying float vHot;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.1, d) * vAlpha;
            gl_FragColor = vec4(mix(vec3(0.75, 0.02, 0.06), vec3(1.6, 0.5, 0.5), vHot * vHot) * a, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    )
    points.frustumCulled = false
    return points
  }

  // ---- Frame --------------------------------------------------------------

  private applyQuality() {
    this.renderer.setPixelRatio(this.quality)
    this.renderer.setSize(this.width, this.height, false)
    this.glow.resize(Math.round(this.width * this.quality), Math.round(this.height * this.quality))
  }

  /** Lowers the resolution on devices that cannot keep up. */
  private watchSpeed(delta: number) {
    if (this.time < INTRO_SECONDS || delta > 200) return
    this.slowFrames = Math.max(0, this.slowFrames + (delta > 23 ? 1 : -0.5))
    if (this.slowFrames < 30 || this.quality <= 0.8) return
    this.slowFrames = 0
    this.quality = Math.max(0.8, this.quality * 0.8)
    this.applyQuality()
  }

  private renderOnce() {
    this.time = INTRO_SECONDS + 10
    this.open = this.openTarget
    this.update(0)
  }

  private update(dt: number) {
    this.time += dt
    const { time, box, camera, pointer } = this
    const follow = (rate: number) => (this.still ? 1 : 1 - Math.exp(-dt * rate))

    this.open += (this.openTarget - this.open) * follow(7)
    const open = this.open
    const busy = this.mode === 'searching'
    const burstTarget = this.mode === 'done' ? 1 : 0
    this.burst += (burstTarget - this.burst) * follow(burstTarget ? 5 : 3)
    this.heat += ((busy ? 1 : 0) - this.heat) * follow(2.2)
    this.wave += dt * 11
    this.ring += dt
    if (busy && this.ring > 0.95) this.ring = 0
    pointer.strength += (pointer.target - pointer.strength) * follow(5)
    pointer.lookX += (pointer.x * pointer.strength - pointer.lookX) * follow(3)
    pointer.lookY += (pointer.y * pointer.strength - pointer.lookY) * follow(3)

    // Box pose. It rides from its slot in the layout to the middle of the open stage.
    if (!this.dragging) {
      const cruise = busy ? 1.1 : 0.16
      this.spin += (cruise - this.spin) * follow(2)
      this.yaw += this.spin * dt
      this.pitchOffset *= 1 - follow(0.8)
    }
    const centre = (px: number, py: number) => [
      (px - this.width / 2) / this.unit,
      (this.height / 2 - py) / this.unit,
    ]
    const [sx, sy] = centre(this.slot.x, this.slot.y)
    const tall = this.width < this.height
    const [ox, oy] = centre(this.width / 2, this.height * (tall ? 0.36 : this.height < 560 ? 0.47 : 0.42))
    const travel = ease(clamp(open * 1.4))
    const bob = this.still ? 0 : Math.sin(time * 0.9) * 0.09
    box.position.set(sx + (ox - sx) * travel, sy + (oy - sy) * travel + bob, 0)
    box.rotation.set(this.pitch + this.pitchOffset - pointer.lookY * 0.22, this.yaw + pointer.lookX * 0.35, 0)
    box.updateMatrixWorld()
    camera.updateMatrixWorld()

    this.turnLayers(dt, busy, open)
    this.placeBlocks(dt, open)
    this.placeCore(open)

    const ignite = this.still ? 1 : ease(clamp((time - INTRO_SECONDS * 0.62) / 0.8))
    const breath = this.still ? 0 : 0.12 * Math.sin(time * 1.7)
    const power = ignite * (1 + breath + this.heat * 1.1 + this.burst * 0.6 + open * 0.4)
    this.coreLight.intensity = 34 * power
    this.core.material[0].emissiveIntensity = ignite * (0.95 + this.heat * 0.35 + breath * 0.4)
    const embers = this.embers.material.uniforms
    embers.time.value = time
    embers.flow.value = ignite * clamp(0.3 + this.heat * 0.6 + this.burst * 0.7 + open * 0.6)
    embers.size.value = 4.2 * this.quality * Math.max(0.75, this.unit / 62)
    this.glow.render(this.scene, camera, time)
    this.onFrame?.({
      time,
      width: this.width,
      height: this.height,
      quality: this.quality,
      x: this.width / 2 + box.position.x * this.unit,
      y: this.height / 2 - box.position.y * this.unit,
      power,
      heat: this.heat,
      burst: this.burst,
      open,
      ring: this.ring,
      pointerX: pointer.lookX,
      pointerY: pointer.lookY,
      pointerStrength: pointer.strength,
    })
  }

  /** Puzzle moves: one slab turns a quarter, then the result becomes the new resting state. */
  private turnLayers(dt: number, busy: boolean, open: number) {
    if (this.still) return
    const turn = this.turnState
    if (turn) {
      turn.age += dt
      if (turn.age < turn.length) return
      const quarter = new Quaternion().setFromAxisAngle(axisOf(turn.axis), (turn.sign * Math.PI) / 2)
      for (const block of this.blocks) {
        if (!inTurn(block, turn)) continue
        block.home.applyQuaternion(quarter).round()
        block.turn.premultiply(quarter).normalize()
      }
      this.turnState = null
      this.turnWait = busy ? 0.02 : 1.1
      return
    }
    this.turnWait -= dt
    if (this.turnWait > 0 || open > 0.02 || this.mode === 'done') return
    const pick = (salt: number) => random(this.turnCount * 97 + salt)
    this.turnCount += 1
    this.turnState = {
      axis: (['y', 'x', 'z'] as const)[this.turnCount % 3],
      layer: pick(1) > 0.5 ? HALF : -HALF,
      depth: pick(2) > 0.55 ? 2 : 1,
      sign: pick(3) > 0.5 ? 1 : -1,
      age: 0,
      length: busy ? 0.3 : 1.25,
    }
  }

  private placeBlocks(dt: number, open: number) {
    const { box, pointer, camera, time } = this
    const toLocal = box.quaternion.clone().invert()

    // Pointer ray in the box's own space. With no pointer, a slow wandering one keeps it alive.
    const idle = 1 - pointer.strength
    const wanderX = box.position.x + Math.sin(time * 0.53) * 2.2
    const wanderY = box.position.y + Math.cos(time * 0.71) * 1.9
    const halfH = camera.position.z * Math.tan((FOV * Math.PI) / 360)
    const aimX = pointer.x * halfH * camera.aspect * pointer.strength + wanderX * idle
    const aimY = pointer.y * halfH * pointer.strength + wanderY * idle
    const origin = camera.position.clone().sub(box.position).applyQuaternion(toLocal)
    const ray = V1.set(aimX, aimY, 0).sub(camera.position).normalize().applyQuaternion(toLocal).clone()
    const force = (0.62 * idle + 1.15 * pointer.strength) * (1 - clamp(open * 4)) * (this.still ? 0.9 : 1)

    const turn = this.turnState
    const turning = turn
      ? Q1.setFromAxisAngle(axisOf(turn.axis), turn.sign * (Math.PI / 2) * ease(clamp(turn.age / turn.length))).clone()
      : null
    const tall = this.width < this.height
    const layout = tall ? TALL_LAYOUT : WIDE_LAYOUT
    const tilePx = tall
      ? Math.min(124, this.width * 0.19, this.height * 0.115)
      : Math.min(128, this.width * 0.082, this.height * 0.16)
    const tile = tilePx / (this.unit * BLOCK)
    // Keeps the top row clear of the site header.
    const ceiling = 1 - (2 * (HEADER + tilePx * 0.6)) / this.height

    this.blocks.forEach((block, index) => {
      const position = P.copy(block.home)
      const turned = Q2.copy(block.turn)
      if (turn && turning && inTurn(block, turn)) {
        position.applyQuaternion(turning)
        turned.premultiply(turning)
      }

      // Part the blocks around the ray, on the near side only.
      const along = V1.copy(position).sub(origin).dot(ray)
      const aside = V2.copy(origin).addScaledVector(ray, along).sub(position).negate()
      const distance = aside.length()
      const near = clamp(-position.dot(ray) / 1.5)
      const push = Math.exp(-((distance / 1.35) ** 2)) * near * force
      const wave = Math.exp(-(((block.home.y - this.wave) / 0.8) ** 2)) * 0.5
      const target = push * 0.8 + wave + this.heat * 0.16 + this.burst * 0.95
      if (this.still) block.out = target
      else {
        block.velocity += ((target - block.out) * 70 - block.velocity * 11) * dt
        block.out += block.velocity * dt
      }
      const outward = V1.copy(position).normalize()
      position.addScaledVector(outward, block.out)
      if (distance > 0.001) position.addScaledVector(aside, (push * 1.15) / Math.max(distance, 0.35))
      let scale = 1

      if (!this.still && time < INTRO_SECONDS) {
        const arrive = easeOut(clamp((time / INTRO_SECONDS - block.delay * 0.4) / 0.6))
        position.lerpVectors(block.scatter, V3.copy(position), arrive)
        turned.copy(Q3.copy(block.scatterTurn).slerp(turned, arrive))
        scale = 0.2 + 0.8 * arrive
      }

      if (open > 0.001) {
        const part = ease(clamp(open * 1.3 - block.delay * 0.3))
        const spot = block.logo >= 0 ? layout[block.logo] : undefined
        if (spot) {
          // Logo blocks settle facing the viewer, drifting a little at different depths.
          const [lx, ly, depth] = spot
          const drift = Math.sin(time * 0.8 + index) * 0.05
          const shrink = (camera.position.z - depth) / camera.position.z
          V3.set(
            lx * halfH * camera.aspect * shrink - pointer.lookX * (0.25 + depth * 0.2),
            Math.min(ly, ceiling) * halfH * shrink + drift - pointer.lookY * (0.2 + depth * 0.15),
            depth,
          ).sub(box.position).applyQuaternion(toLocal)
          position.lerp(V3, part)
          Q3.setFromEuler(E1.set(-pointer.lookY * 0.3 + drift, pointer.lookX * 0.45 + drift, 0)).premultiply(toLocal)
          turned.slerp(Q3, part)
          scale += (tile - scale) * part
        } else {
          position.lerp(block.away, part)
          turned.slerp(block.scatterTurn, part)
          scale += ((block.logo >= 0 ? 0 : block.awayScale) - scale) * part
        }
      }

      M.compose(position, turned, S.setScalar(Math.max(scale, 0.0001)))
      this.blockMesh.setMatrixAt(index, M)
      if (block.logo >= 0) {
        const logo = this.logoMeshes[block.logo]
        logo.matrix.copy(M).multiply(LOGO_OFFSET)
        logo.matrixWorldNeedsUpdate = true
        logo.material.opacity = (0.5 + 0.5 * clamp(open * 2)) * clamp((time - INTRO_SECONDS * 0.7) * 2)
      }
    })
    this.blockMesh.instanceMatrix.needsUpdate = true
  }

  private placeCore(open: number) {
    // Faces the viewer whenever the box is open, otherwise turns with it.
    const reveal = Math.max(ease(clamp(open * 1.5)), clamp(this.burst))
    const facing = Q1.setFromEuler(E1.set(-this.pointer.lookY * 0.35, this.pointer.lookX * 0.5, 0))
      .premultiply(Q2.copy(this.box.quaternion).invert())
    this.core.quaternion.identity().slerp(facing, reveal)
    const pop = this.still ? 1 : easeOut(clamp((this.time - INTRO_SECONDS * 0.5) / 0.9))
    // Once open it has its own size, so it reads the same on every screen.
    const stage = Math.min(this.width * 0.3, this.height * (this.height < 560 ? 0.2 : 0.27)) / (this.unit * CORE)
    const closed = 1 + this.burst * 0.12
    this.core.scale.setScalar(Math.max(0.001, pop) * (closed + (stage - closed) * ease(clamp(open))))
  }
}

const axisOf = (axis: 'x' | 'y' | 'z') => AXES[axis]
const inTurn = (block: Block, { axis, layer, depth }: Turn) => Math.abs(block.home[axis] - layer) < depth - 0.5

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) }
const LOGO_OFFSET = new Matrix4().makeTranslation(0, 0, BLOCK / 2 + 0.004)

// Scratch objects, reused so the frame loop does not allocate per block.
const V1 = new Vector3()
const V2 = new Vector3()
const V3 = new Vector3()
const P = new Vector3()
const S = new Vector3()
const Q1 = new Quaternion()
const Q2 = new Quaternion()
const Q3 = new Quaternion()
const M = new Matrix4()
const E1 = new Euler()
