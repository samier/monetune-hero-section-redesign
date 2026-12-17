import type { Logo } from './data'
import type { InkBox } from './printInk'
import { ATLAS, FULLSCREEN, MAX_DROPS, MAX_SPLASHES, MAX_STONES, RIPPLE_STEP, STAGE } from './liquidShaders'

/**
 * The liquid stage: a drop of brand red that carries the Monetunes logo, lying
 * on a black or white liquid that really ripples. One full-screen shader in plain WebGL 2.
 */

export type LiquidTone = 'dark' | 'light'
export type LiquidMode = 'idle' | 'searching' | 'done'
/** Where the mark sits on the stage, in CSS pixels. */
export type LiquidSlot = { x: number; y: number; size: number }

type Options = { logos: Logo[]; mark: string; tone: LiquidTone; still: boolean }

/** Size of one ripple cell in CSS pixels. */
const CELL = 5
const STEP = 1 / 120
const IMPACT = 0.42
const SATELLITES = 11

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const ease = (t: number) => t * t * (3 - 2 * t)
const easeOut = (t: number) => 1 - (1 - t) ** 3
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Overshoots a little, like something soft settling. */
const settle = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(7.5 * t))
const random = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/** A round photo on the page that gets a rim of red liquid. */
export type Dock = { id: string; x: number; y: number; r: number }
type Docked = Dock & { toX: number; toY: number; toR: number; vx: number; vy: number; held: boolean; leaving: boolean }
type Satellite = { angle: number; far: number; size: number; pace: number; x: number; y: number; vx: number; vy: number; grow: number }
type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }

export class LiquidScene {
  readonly canvas = document.createElement('canvas')
  private readonly gl: WebGL2RenderingContext
  private readonly still: boolean
  private readonly tone: LiquidTone
  private readonly ripple: Program
  private readonly stage: Program
  private readonly textures: Record<'mark' | 'ink' | 'statement' | 'logos', WebGLTexture>
  private water: { texture: WebGLTexture; buffer: WebGLFramebuffer }[] = []
  private grid = { width: 1, height: 1 }
  private readonly canRipple: boolean

  private width = 1
  private height = 1
  private slot: LiquidSlot = { x: 0, y: 0, size: 1 }
  private density = Math.min(window.devicePixelRatio || 1, 2)
  private slowFrames = 0
  private frame = 0
  private last = 0
  private time = 0
  private carry = 0
  private ready = false
  private landed = false

  private mode: LiquidMode = 'idle'
  private openTarget = 0
  private open = 0
  /** True while text sits beside the mark, so loose drops stay close to it. */
  private crowded = false
  private swell = 0
  private swellSpeed = 0
  private nextBeat = 4
  private splashes: number[][] = []
  private readonly satellites: Satellite[] = []
  private docks: Docked[] = []
  private readonly inkBoxes: Record<'ink' | 'statement', InkBox> = {
    ink: { x: 0, y: 0, width: 1, height: 1 },
    statement: { x: 0, y: 0, width: 1, height: 1 },
  }
  /** When the printed line started to spread from the mark, and how visible it is. */
  private ink = { since: IMPACT + 0.05, shown: 1, target: 1 }
  private readonly pointer = { x: 0, y: 0, vx: 0, vy: 0, dropX: 0, dropY: 0, size: 0, active: false, seen: false }
  private readonly logoCount: number

  constructor({ logos, mark, tone, still }: Options) {
    this.still = still
    this.tone = tone
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL 2 is not available')
    this.gl = gl
    this.canRipple = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    this.ripple = this.link(RIPPLE_STEP)
    this.stage = this.link(STAGE)
    const corners = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.textures = { mark: this.texture(), ink: this.texture(), statement: this.texture(), logos: this.texture() }
    this.logoCount = Math.min(logos.length, MAX_STONES)
    this.loadLogos(logos)
    this.loadMark(mark)
    for (let i = 0; i < SATELLITES; i++)
      this.satellites.push({
        angle: (i / SATELLITES) * Math.PI * 2 + random(i) * 0.5,
        far: 0.6 + random(i + 40) * 0.62,
        size: 0.018 + random(i + 80) ** 2 * 0.05,
        pace: 0.04 + random(i + 120) * 0.07,
        x: 0, y: 0, vx: 0, vy: 0, grow: 0,
      })
  }

  resize(width: number, height: number, slot: LiquidSlot) {
    const sameSize = width === this.width && height === this.height
    this.width = width
    this.height = height
    this.slot = slot
    if (!sameSize) {
      this.applyDensity()
      this.buildWater()
    }
    if (this.still) this.renderOnce()
    else if (!this.frame && this.time > 0) this.draw()
  }

  /** Text to print on the surface, and where it goes. */
  setInk(name: 'ink' | 'statement', canvas: HTMLCanvasElement, box: InkBox) {
    const { gl } = this
    this.inkBoxes[name] = box
    gl.bindTexture(gl.TEXTURE_2D, this.textures[name])
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    if (this.still) this.renderOnce()
  }

  /** Moves the mark, e.g. while the layout makes room for the next step. */
  setSlot(slot: LiquidSlot) {
    this.slot = slot
  }

  setCrowded(crowded: boolean) {
    this.crowded = crowded
  }

  /** Sends a drop out of the mark for each photo. Photos that are gone give theirs back. */
  setDocks(next: Dock[]) {
    const { slot } = this
    for (const dock of this.docks) if (!next.some(({ id }) => id === dock.id)) dock.leaving = true
    for (const { id, x, y, r } of next) {
      let dock = this.docks.find((other) => other.id === id)
      if (!dock) {
        dock = { id, x: slot.x, y: slot.y, r: slot.size * 0.06, toX: x, toY: y, toR: r, vx: 0, vy: 0, held: false, leaving: false }
        this.docks.push(dock)
        this.swellSpeed += 0.05
      }
      Object.assign(dock, { toX: x, toY: y, toR: r, leaving: false, held: false })
      if (this.still) Object.assign(dock, { x, y, r })
    }
    if (this.still) {
      this.docks = this.docks.filter((dock) => !dock.leaving)
      this.renderOnce()
    }
  }

  /** Swells the drop around one photo. */
  holdDock(id: string | null) {
    for (const dock of this.docks) {
      if (dock.id === id && !dock.held) this.splash(dock.x, dock.y, dock.r, -0.7)
      dock.held = dock.id === id
    }
  }

  hideInk() {
    this.ink.target = 0
  }

  /** Washes the printed line in, on a wave from the mark. */
  revealInk() {
    this.ink = { since: this.time, shown: 1, target: 1 }
    if (this.landed) this.splash(this.slot.x, this.slot.y, this.slot.size * 0.2, -2.2)
    if (this.still) this.renderOnce()
  }

  get inkDensity() {
    return Math.min(window.devicePixelRatio || 1, 2)
  }

  start() {
    if (this.still) return this.renderOnce()
    if (this.frame) return
    this.last = performance.now()
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick)
      const delta = now - this.last
      this.last = now
      if (!this.ready) return
      this.watchSpeed(delta)
      this.update(Math.min(delta, 50) / 1000)
      this.draw()
    }
    this.frame = requestAnimationFrame(tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  setMode(mode: LiquidMode) {
    if (mode === this.mode) return
    this.mode = mode
    if (mode === 'done') {
      this.swellSpeed += 0.42
      this.splash(this.slot.x, this.slot.y, this.slot.size * 0.2, -1.5)
      for (const drop of this.satellites) {
        // Full again: everything bursts back out to its orbit.
        const push = this.slot.size * (2 + random(drop.angle) * 2)
        Object.assign(drop, { x: this.slot.x, y: this.slot.y, vx: Math.cos(drop.angle) * push, vy: Math.sin(drop.angle) * push, grow: 0.3 })
      }
    }
  }

  setOpen(open: number) {
    this.openTarget = open
  }

  point(x: number, y: number) {
    const { pointer } = this
    if (pointer.seen) {
      const speed = Math.hypot(x - pointer.x, y - pointer.y)
      if (speed > 2) this.splash(x, y, 15, -Math.min(0.34, speed * 0.011))
    } else Object.assign(pointer, { dropX: x, dropY: y })
    Object.assign(pointer, { x, y, active: true, seen: true })
  }

  leave() {
    this.pointer.active = false
  }

  press(x: number, y: number) {
    this.splash(x, y, 34, -1.5)
    for (const drop of this.satellites) {
      const dx = drop.x - x
      const dy = drop.y - y
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / 420)
      const length = Math.hypot(dx, dy) || 1
      drop.vx += (dx / length) * near * 900
      drop.vy += (dy / length) * near * 900
    }
  }

  dispose() {
    this.stop()
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  // ---- Set-up -------------------------------------------------------------

  private link(fragment: string): Program {
    const { gl } = this
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, FULLSCREEN], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
    }
    gl.bindAttribLocation(program, 0, 'corner')
    gl.linkProgram(program)
    const found = new Map<string, WebGLUniformLocation | null>()
    const at = (name: string) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name))
      return found.get(name)!
    }
    return { program, at }
  }

  private texture() {
    const { gl } = this
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
    return texture
  }

  private buildWater() {
    const { gl } = this
    for (const { texture, buffer } of this.water) {
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(buffer)
    }
    this.grid = { width: Math.ceil(this.width / CELL), height: Math.ceil(this.height / CELL) }
    this.water = [0, 1].map(() => {
      const texture = this.texture()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, this.grid.width, this.grid.height, 0, gl.RGBA, gl.HALF_FLOAT, null)
      const buffer = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      return { texture, buffer }
    })
  }

  private loadMark(src: string) {
    const image = new Image()
    image.onload = () => {
      const { gl } = this
      gl.bindTexture(gl.TEXTURE_2D, this.textures.mark)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      this.ready = true
      if (this.still) this.renderOnce()
    }
    image.src = src
  }

  private loadLogos(logos: Logo[]) {
    const { gl } = this
    const { columns, rows, cell } = ATLAS
    const sheet = document.createElement('canvas')
    sheet.width = columns * cell
    sheet.height = rows * cell
    const ctx = sheet.getContext('2d')!
    let left = this.logoCount
    logos.slice(0, MAX_STONES).forEach((logo, index) => {
      const image = new Image()
      image.onload = () => {
        const room = cell * 0.86
        const scale = Math.min(room / image.width, room / image.height)
        const w = image.width * scale
        const h = image.height * scale
        ctx.drawImage(image, ((index % columns) + 0.5) * cell - w / 2, (Math.floor(index / columns) + 0.5) * cell - h / 2, w, h)
        if (--left) return
        gl.bindTexture(gl.TEXTURE_2D, this.textures.logos)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      }
      image.src = logo.src
    })
  }

  // ---- Frame --------------------------------------------------------------

  private applyDensity() {
    this.canvas.width = Math.round(this.width * this.density)
    this.canvas.height = Math.round(this.height * this.density)
  }

  /** Lowers the resolution on devices that cannot keep up. */
  private watchSpeed(delta: number) {
    if (this.time < 2 || delta > 200) return
    this.slowFrames = Math.max(0, this.slowFrames + (delta > 23 ? 1 : -0.5))
    if (this.slowFrames < 24 || this.density <= 0.9) return
    this.slowFrames = 0
    this.density = Math.max(0.9, this.density * 0.8)
    this.applyDensity()
  }

  private renderOnce() {
    if (!this.ready) return
    this.time = 12
    for (const drop of this.satellites) {
      const home = this.home(drop)
      Object.assign(drop, { x: home.x, y: home.y, grow: 1 })
    }
    this.draw()
  }

  private splash(x: number, y: number, radius: number, strength: number) {
    if (this.still) return
    if (this.splashes.length < MAX_SPLASHES) this.splashes.push([x, y, Math.max(radius, CELL * 1.6), strength])
  }

  private home(drop: Satellite) {
    const { slot, time, open } = this
    // To the left and right of the big drop, clear of the menu and the headline.
    const side = Math.cos(drop.angle) < 0 ? -1 : 1
    const far = slot.size * ((this.crowded ? 0.54 + (drop.far - 0.6) * 0.24 : drop.far) + open * 1.6)
    if (this.crowded && this.width > this.height) {
      // The text has one side of the mark, so the loose drops curve around the other.
      const away = slot.x < this.width / 2 ? -1 : 1
      const turn = (drop.angle / (Math.PI * 2 + 0.5) - 0.5) * Math.PI * 0.9 + Math.sin(time * drop.pace * 3 + drop.angle) * 0.08
      return { x: Math.min(this.width - 18, Math.max(18, slot.x + away * Math.cos(turn) * far)), y: slot.y + Math.sin(turn) * far }
    }
    const x = slot.x + side * far + Math.sin(time * drop.pace * 4 + drop.angle * 3) * slot.size * 0.07
    return {
      x: open > 0.05 ? x : Math.min(this.width - 18, Math.max(18, x)),
      y: slot.y + slot.size * 0.46 * Math.sin(drop.angle * 2.3 + time * drop.pace * 2) + Math.sin(time * 0.7 + drop.angle * 5) * 6,
    }
  }

  private update(dt: number) {
    this.time += dt
    const { time, slot, pointer } = this
    const follow = (rate: number) => 1 - Math.exp(-dt * rate)
    this.open += (this.openTarget - this.open) * follow(7)
    this.ink.shown += (this.ink.target - this.ink.shown) * follow(22)

    if (!this.landed && time > IMPACT) {
      this.landed = true
      this.splash(slot.x, slot.y, slot.size * 0.16, -3.2)
    }
    // The mark gives off a slow beat, like a speaker cone.
    if (time > this.nextBeat && this.open < 0.3) {
      const busy = this.mode === 'searching'
      this.nextBeat = time + (busy ? 0.55 : 3.4)
      this.splash(slot.x, slot.y, slot.size * 0.2, busy ? -0.75 : -0.42)
      this.swellSpeed += busy ? 0.05 : 0.04
    }
    const rest = this.mode === 'searching' ? 0.006 : this.mode === 'done' ? 0.012 : 0
    this.swellSpeed += ((rest - this.swell) * 150 - this.swellSpeed * 9) * dt
    this.swell = Math.min(0.026, this.swell + this.swellSpeed * dt)

    this.moveSatellites(dt)
    this.moveDocks(dt)

    const reach = pointer.active && this.open < 0.5 ? Math.min(30, slot.size * 0.06) : 0
    pointer.size += (reach - pointer.size) * follow(6)
    pointer.vx += ((pointer.x - pointer.dropX) * 120 - pointer.vx * 17) * dt
    pointer.vy += ((pointer.y - pointer.dropY) * 120 - pointer.vy * 17) * dt
    pointer.dropX += pointer.vx * dt
    pointer.dropY += pointer.vy * dt

    if (this.canRipple) {
      this.carry = Math.min(this.carry + dt, STEP * 6)
      while (this.carry >= STEP) {
        this.carry -= STEP
        this.stepWater()
      }
    }
  }

  private moveDocks(dt: number) {
    const { slot } = this
    for (const dock of this.docks) {
      const toX = dock.leaving ? slot.x : dock.toX
      const toY = dock.leaving ? slot.y : dock.toY
      const toR = dock.leaving ? slot.size * 0.05 : dock.toR * (dock.held ? 1.09 : 1)
      dock.vx += ((toX - dock.x) * 62 - dock.vx * 13) * dt
      dock.vy += ((toY - dock.y) * 62 - dock.vy * 13) * dt
      dock.x += dock.vx * dt
      dock.y += dock.vy * dt
      dock.r += (toR - dock.r) * (1 - Math.exp(-dt * 7))
    }
    this.docks = this.docks.filter((dock) => {
      const back = dock.leaving && Math.hypot(dock.x - slot.x, dock.y - slot.y) < slot.size * 0.25
      if (back) this.swellSpeed += 0.06
      return !back
    })
  }

  private moveSatellites(dt: number) {
    const { slot, pointer, time } = this
    const searching = this.mode === 'searching'
    this.satellites.forEach((drop, index) => {
      if (time < 1.1 + index * 0.06) {
        // They are thrown out by the first impact.
        Object.assign(drop, { x: slot.x, y: slot.y, grow: 0 })
        return
      }
      const home = this.home(drop)
      let pull = 9
      if (searching) {
        home.x = slot.x + Math.cos(drop.angle * 3) * slot.size * 0.3
        home.y = slot.y + Math.sin(drop.angle * 3) * slot.size * 0.3
        pull = 16
        if (Math.hypot(drop.x - home.x, drop.y - home.y) < slot.size * 0.07) {
          // Collected: the mark swells, and the next drop comes in from off stage.
          this.swellSpeed += 0.03
          this.splash(drop.x, drop.y, 20, -0.8)
          // From any side, or only from the side without text.
          const spread = random(time * 13 + index) * Math.PI
          const angle = !this.crowded ? spread * 2 : this.width > this.height && slot.x < this.width / 2 ? spread + Math.PI / 2 : this.width > this.height ? spread - Math.PI / 2 : spread + Math.PI
          const far = Math.max(this.width, this.height) * 0.62
          Object.assign(drop, { x: slot.x + Math.cos(angle) * far, y: slot.y + Math.sin(angle) * far, vx: 0, vy: 0 })
        }
      } else if (pointer.active) {
        const dx = pointer.x - drop.x
        const dy = pointer.y - drop.y
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 230)
        drop.vx += dx * near * 16 * dt
        drop.vy += dy * near * 16 * dt
      }
      const drag = searching ? 3.4 : 4.6
      drop.vx += ((home.x - drop.x) * pull - drop.vx * drag) * dt
      drop.vy += ((home.y - drop.y) * pull - drop.vy * drag) * dt
      drop.x += drop.vx * dt
      drop.y += drop.vy * dt
      drop.grow += (1 - drop.grow) * (1 - Math.exp(-dt * 3))
    })
  }

  private stepWater() {
    const { gl, ripple, water, grid } = this
    gl.useProgram(ripple.program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, water[1].buffer)
    gl.viewport(0, 0, grid.width, grid.height)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, water[0].texture)
    gl.uniform1i(ripple.at('water'), 0)
    gl.uniform2f(ripple.at('grid'), grid.width, grid.height)
    gl.uniform1f(ripple.at('cell'), CELL)
    gl.uniform1i(ripple.at('splashCount'), this.splashes.length)
    if (this.splashes.length) gl.uniform4fv(ripple.at('splashes'), this.splashes.flat())
    this.splashes = []
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    water.reverse()
  }

  private draw() {
    const { gl, stage, slot, time, open, pointer } = this
    if (!this.ready || !this.water.length) return
    const drops: number[] = []
    const addDrop = (x: number, y: number, r: number, gooey: number) => {
      if (drops.length < MAX_DROPS * 4) drops.push(x, y, r, gooey)
    }
    const fade = 1 - ease(clamp((open - 0.75) * 4)) * 0.35
    for (const drop of this.satellites) addDrop(drop.x, drop.y, drop.size * slot.size * drop.grow * fade, 1.5)
    for (const dock of this.docks) addDrop(dock.x, dock.y, dock.r * fade, 0.25)
    if (pointer.size > 0.5) addDrop(pointer.dropX, pointer.dropY, pointer.size, 2.2)
    const stones = this.placeStones(addDrop)

    const form = this.still ? 1 : settle((time - IMPACT) * 1.15)
    const melt = ease(clamp(open * 2.4 - 0.15))
    const small = slot.size * 0.16 * easeOut(clamp(time / IMPACT))
    const radius = lerp(small, slot.size * 0.47, form) * (1 + this.swell * 4) * (1 - melt)
    const logo = (this.still ? 1 : ease(clamp((time - IMPACT - 0.25) * 2.5))) * (1 - ease(clamp(open * 9 - 0.1)))
    const reveal = this.still ? 1e5 : Math.max(0, time - this.ink.since) * Math.max(this.width, this.height) * 0.95

    gl.useProgram(stage.program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    const maps = { water: this.water[0].texture, markMap: this.textures.mark, ink: this.textures.ink, statement: this.textures.statement, logos: this.textures.logos }
    Object.entries(maps).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(stage.at(name), unit)
    })
    gl.uniform2f(stage.at('size'), this.width, this.height)
    gl.uniform2f(stage.at('grid'), this.grid.width, this.grid.height)
    gl.uniform1f(stage.at('density'), this.canvas.width / this.width)
    gl.uniform1f(stage.at('time'), time)
    gl.uniform3f(stage.at('mark'), slot.x, slot.y, slot.size)
    gl.uniform4f(stage.at('shape'), radius, logo, 0, 0)
    gl.uniform1i(stage.at('dropCount'), drops.length / 4)
    if (drops.length) gl.uniform4fv(stage.at('drops'), drops)
    gl.uniform1i(stage.at('stoneCount'), stones.length)
    if (stones.length) {
      gl.uniform4fv(stage.at('stones'), stones.flatMap((stone) => [stone.x, stone.y, stone.r, stone.fill]))
      gl.uniform2fv(stage.at('stoneInfo'), stones.flatMap((stone) => [stone.depth, stone.logo]))
    }
    for (const name of ['ink', 'statement'] as const) {
      const box = this.inkBoxes[name]
      gl.uniform4f(stage.at(`${name}Box`), box.x, box.y, box.width, box.height)
    }
    gl.uniform4f(stage.at('inkState'), this.ink.shown * (1 - ease(clamp(open * 5 - 0.1))), reveal, ease(clamp((open - 0.6) * 4)), 0)
    gl.uniform1f(stage.at('dark'), this.tone === 'dark' ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** The big drop breaks into small ones, which turn to black stone on their way to the ring. */
  private placeStones(addDrop: (x: number, y: number, r: number, gooey: number) => void) {
    const { width, height, slot, time, open } = this
    if (open < 0.02) return []
    const tall = height > width
    const count = Math.min(this.logoCount, tall ? 10 : MAX_STONES)
    const radiusX = tall ? width * 0.375 : Math.min(width * 0.415, height * (height < 480 ? 1.15 : 0.85))
    const radiusY = height * (tall ? 0.33 : 0.31)
    const base = tall ? Math.min(width * 0.1, height * 0.066) : Math.min(width * 0.042, height * 0.08)
    const spin = time * 0.07 + open * 1.5
    return Array.from({ length: count }, (_, index) => {
      const part = ease(clamp(open * 1.75 - 0.12 - random(index + 7) * 0.4))
      const even = (index / count) * Math.PI * 2 + spin
      // Spreads the stones where the ellipse turns, so they do not bunch up.
      const angle = even + (tall ? 0.12 : 0.09) * Math.sin(even * 2)
      const depth = Math.sin(angle)
      const scale = 1 + depth * (tall ? 0.18 : 0.36)
      const start = random(index + 31) * Math.PI * 2
      const fromX = slot.x + Math.cos(start) * slot.size * 0.3
      const fromY = slot.y + Math.sin(start) * slot.size * 0.3
      const toX = width / 2 + Math.cos(angle) * radiusX
      // Tilted, so the ring reads as a circle seen at an angle.
      const toY = height * 0.53 + depth * radiusY - Math.cos(angle) * height * (tall ? 0.03 : 0.07)
      const bend = Math.sin(part * Math.PI) * slot.size * 0.22 * (random(index + 3) - 0.5)
      const x = lerp(fromX, toX, part) + bend
      const y = lerp(fromY, toY, part) - bend
      const r = base * scale * lerp(0.2, 1, clamp(open * 3)) * clamp(open * 6)
      const fill = ease(clamp((part - 0.62) / 0.36))
      if (fill < 1) addDrop(x, y, r, 1.4)
      return { x, y, r, fill, depth, logo: index }
    }).sort((a, b) => a.depth - b.depth)
  }
}
