/**
 * Draws the record: grooves, ripples and the royalty trails that run along
 * them into the label. Plain TypeScript with no React, so the frame loop never
 * triggers a render.
 *
 * Distances are fractions of the record radius (0 = centre, 1 = edge).
 * Angles are radians in the record's own frame, so they turn with it.
 */

export const LABEL_RADIUS = 0.27
/** Record radius as a share of the square stage's side. */
export const RECORD_SCALE = 0.47

const FIRST_GROOVE = 0.315
const GROOVES = 46
const POINTS = 240
const TAU = Math.PI * 2
/** Silent bands between tracks, as on a pressed record. */
const TRACK_GAPS = new Set([13, 30])

const RIPPLE_LIFE = 1.5
const TRAIL_STEPS = 30

export type Source = { radius: number; angle: number }

type Ripple = { age: number; strength: number }
type Trail = { source: Source; age: number; duration: number; turns: number }

export type FrameState = {
  /** Record rotation in radians. */
  rotation: number
  /** 0 to 1: how much of the record has been cut. */
  reveal: number
  /** 0 is calm, 1 is loud. */
  energy: number
  /** Grooves outside this radius have been played and glow red. 1 = none. */
  played: number
  /** Pointer position in record radii from the centre. */
  pointerX: number
  pointerY: number
  /** 0 to 1 */
  pointerStrength: number
  /** Groove to light up for a hovered society. */
  focusRadius: number
  focusStrength: number
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => t * t * (3 - 2 * t)

const COS = new Float32Array(POINTS + 1)
const SIN = new Float32Array(POINTS + 1)
for (let p = 0; p <= POINTS; p++) {
  COS[p] = Math.cos((p / POINTS) * TAU)
  SIN[p] = Math.sin((p / POINTS) * TAU)
}

/** The "recording": bursts of waveform cut into each groove, separated by quiet. */
function cutGrooves(): Float32Array[] {
  return Array.from({ length: GROOVES }, (_, ring) => {
    const wave = new Float32Array(POINTS + 1)
    for (let p = 0; p <= POINTS; p++) {
      const a = (p / POINTS) * TAU
      const burst = Math.max(0, Math.sin(2 * a + ring * 0.16)) ** 2
      const swell = 0.35 + 0.65 * Math.max(0, Math.sin(3 * a - ring * 0.21))
      wave[p] = burst * swell * Math.sin(19 * a + ring * 0.5) * Math.cos(8 * a - ring * 0.9)
    }
    return wave
  })
}

export class GrooveRenderer {
  private readonly ctx: CanvasRenderingContext2D
  private readonly waves = cutGrooves()
  private ripples: Ripple[] = []
  private trails: Trail[] = []
  private size = 0
  private clock = 0
  private readonly onArrive: () => void

  constructor(ctx: CanvasRenderingContext2D, onArrive: () => void) {
    this.ctx = ctx
    this.onArrive = onArrive
  }

  resize(size: number, pixelRatio: number) {
    this.size = size
    this.ctx.canvas.width = Math.round(size * pixelRatio)
    this.ctx.canvas.height = Math.round(size * pixelRatio)
    this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  }

  ripple(strength = 1) {
    if (this.ripples.length > 8) this.ripples.shift()
    this.ripples.push({ age: 0, strength })
  }

  sendRoyalty(source: Source, duration = 3) {
    this.trails.push({ source, age: 0, duration, turns: 0.55 + source.radius * 0.5 })
  }

  draw(dt: number, state: FrameState) {
    const { ctx, size } = this
    if (!size) return
    const R = size * RECORD_SCALE
    this.clock += dt

    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.translate(size / 2, size / 2)
    this.drawBody(R, state)
    ctx.rotate(state.rotation)
    this.drawGrooves(R, state)
    this.drawTrails(R, dt)
    ctx.restore()

    for (const ripple of this.ripples) ripple.age += dt
    this.ripples = this.ripples.filter((ripple) => ripple.age < RIPPLE_LIFE)
  }

  private drawBody(R: number, { reveal }: FrameState) {
    const { ctx } = this
    const alpha = easeOut(clamp(reveal * 1.4))
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#0e0e0e'
    ctx.beginPath()
    ctx.arc(0, 0, R * 1.018, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = 'rgba(249,249,249,0.16)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  private drawGrooves(R: number, state: FrameState) {
    const { ctx } = this
    const { rotation, reveal, energy, played, pointerStrength, focusRadius, focusStrength } = state

    // The light source stays still while the record turns beneath it.
    const sheen = ctx.createConicGradient(-rotation - 0.95 + state.pointerX * 0.25, 0, 0)
    for (const [stop, alpha] of [
      [0, 0.95], [0.06, 0.5], [0.16, 0.2], [0.36, 0.18], [0.44, 0.42],
      [0.5, 0.78], [0.56, 0.4], [0.66, 0.18], [0.88, 0.2], [0.95, 0.55], [1, 0.95],
    ]) {
      sheen.addColorStop(stop, `rgba(249,249,249,${alpha})`)
    }

    // Pointer, moved into the record's rotating frame.
    const cos = Math.cos(-rotation)
    const sin = Math.sin(-rotation)
    const px = (state.pointerX * cos - state.pointerY * sin) * R
    const py = (state.pointerX * sin + state.pointerY * cos) * R
    const reach = R * 0.2
    const reachSq = 2 * reach * reach

    const loudness = R * (0.008 + energy * 0.022) * (0.85 + 0.15 * Math.sin(this.clock * 2.1))

    for (let ring = 0; ring < GROOVES; ring++) {
      if (TRACK_GAPS.has(ring)) continue
      const u = FIRST_GROOVE + ((1 - FIRST_GROOVE) * ring) / (GROOVES - 1)
      const cut = easeInOut(clamp((reveal * 1.6 - u) / 0.6))
      if (cut <= 0) continue

      let push = 0
      for (const ripple of this.ripples) {
        const life = ripple.age / RIPPLE_LIFE
        const front = LABEL_RADIUS + easeOut(life) * 0.95
        const distance = (u - front) / 0.06
        push += Math.exp(-distance * distance) * (1 - life) * ripple.strength
      }

      const wave = this.waves[ring]
      const base = u * R + push * R * 0.012
      const amplitude = loudness * (1 + push * 1.6)
      const points = Math.round(POINTS * cut)

      ctx.beginPath()
      for (let p = 0; p <= points; p++) {
        let x = COS[p] * base
        let y = SIN[p] * base
        let r = wave[p] * amplitude
        if (pointerStrength > 0.01) {
          const dx = x - px
          const dy = y - py
          const near = Math.exp(-(dx * dx + dy * dy) / reachSq) * pointerStrength
          if (near > 0.01) r += near * R * 0.016 * Math.sin(p * 1.15 + ring * 0.7 + this.clock * 7)
        }
        x += COS[p] * r
        y += SIN[p] * r
        if (p === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      if (points === POINTS) ctx.closePath()

      const focus = focusStrength * Math.exp(-(((u - focusRadius) / 0.045) ** 2))
      const lit = played < 1 && u > played ? 0.85 : 0
      const red = clamp(Math.max(focus, lit, push * 0.55))

      ctx.lineWidth = 1
      if (red < 0.99) {
        ctx.globalAlpha = (1 - red) * (1 + push * 0.5)
        ctx.strokeStyle = sheen
        ctx.stroke()
      }
      if (red > 0.01) {
        ctx.globalAlpha = red * 0.85
        ctx.strokeStyle = '#d81a37'
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }

  private drawTrails(R: number, dt: number) {
    const { ctx } = this
    ctx.lineCap = 'round'
    let arrived = 0

    for (const trail of this.trails) {
      trail.age += dt
      const { source, turns } = trail
      const head = trail.age / trail.duration
      const at = (t: number): [number, number] => {
        const eased = easeInOut(clamp(t))
        const r = (source.radius + (LABEL_RADIUS - source.radius) * eased) * R
        const a = source.angle + turns * TAU * eased
        return [Math.cos(a) * r, Math.sin(a) * r]
      }

      const length = 0.24
      let [x, y] = at(head - length)
      for (let step = 1; step <= TRAIL_STEPS; step++) {
        const k = step / TRAIL_STEPS
        const [nx, ny] = at(head - length * (1 - k))
        ctx.globalAlpha = k * k
        ctx.lineWidth = 1 + k * 2
        ctx.strokeStyle = '#ee2345'
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(nx, ny)
        ctx.stroke()
        x = nx
        y = ny
      }
      if (head < 1) {
        ctx.globalAlpha = 1
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(x, y, 2, 0, TAU)
        ctx.fill()
      }
      if (head >= 1 && head - dt / trail.duration < 1) arrived++
    }

    ctx.globalAlpha = 1
    this.trails = this.trails.filter((trail) => trail.age / trail.duration < 1.24)
    for (let i = 0; i < arrived; i++) {
      this.ripple(0.45)
      this.onArrive()
    }
  }
}
