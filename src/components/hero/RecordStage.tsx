import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { GrooveRenderer, RECORD_SCALE, type Source } from './grooveRenderer'
import { EASE_OUT, INTRO } from './motionPresets'
import { RecordLabel } from './RecordLabel'
import { SocietyNode } from './SocietyNode'
import { NEEDLE_END, NEEDLE_REST, NEEDLE_START, Tonearm } from './Tonearm'
import type { Society } from './data'

/** Length of one search pass of the needle, in seconds. */
export const SCAN_SECONDS = 3

export type RecordStageHandle = {
  /** Sends a ripple out from the label, e.g. on each keystroke. */
  ripple: () => void
}

type RecordStageProps = {
  societies: Society[]
  societyCount: number
  scanning?: boolean
  className?: string
}

const OUTER = 0.79
const INNER = 0.52
const CRUISE = 0.1 // rad/s, about one turn a minute
const DEG = 180 / Math.PI

const sourceOf = (index: number, total: number): Source => ({
  radius: index % 2 === 0 ? OUTER : INNER,
  angle: (index / total) * Math.PI * 2 - Math.PI * 0.57,
})

export const RecordStage = forwardRef<RecordStageHandle, RecordStageProps>(function RecordStage(
  { societies, societyCount, scanning = false, className = '' },
  ref,
) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<GrooveRenderer | null>(null)
  const inView = useInView(stageRef, { amount: 0.05 })
  const reduced = useReducedMotion() ?? false
  const [focused, setFocused] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)

  const rotation = useMotionValue(0)
  const rotationDeg = useTransform(rotation, (r) => r * DEG)
  const reveal = useMotionValue(0)
  const needle = useMotionValue(NEEDLE_REST)
  const glow = useMotionValue(0.35)
  const focusStrength = useSpring(0, { stiffness: 160, damping: 24 })
  const focusRadius = useRef(OUTER)

  const pointerX = useSpring(0, { stiffness: 120, damping: 22 })
  const pointerY = useSpring(0, { stiffness: 120, damping: 22 })
  const pointerStrength = useSpring(0, { stiffness: 90, damping: 22 })
  const tiltX = useTransform(pointerY, [-1, 1], [7, -7])
  const tiltY = useTransform(pointerX, [-1, 1], [-7, 7])

  // Per-frame values that never need a render.
  const sim = useRef({ velocity: CRUISE, energy: 0, lastAngle: 0, nextRoyalty: INTRO.royalties as number, turn: 0 })

  useImperativeHandle(
    ref,
    () => ({
      ripple: () => {
        if (reduced) return
        rendererRef.current?.ripple(1)
        sim.current.energy = Math.min(1, sim.current.energy + 0.22)
      },
    }),
    [reduced],
  )

  const drawFrame = (dt: number) =>
    rendererRef.current?.draw(dt, {
      rotation: rotation.get(),
      reveal: reveal.get(),
      energy: sim.current.energy,
      played: scanning ? needle.get() : 1,
      pointerX: pointerX.get(),
      pointerY: pointerY.get(),
      pointerStrength: pointerStrength.get(),
      focusRadius: focusRadius.current,
      focusStrength: focusStrength.get(),
    })
  const drawRef = useRef(drawFrame)
  useEffect(() => {
    drawRef.current = drawFrame
  })

  // Canvas set-up, and a redraw whenever the stage changes size.
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const renderer = new GrooveRenderer(ctx, () => {
      animate(glow, [1, 0.35], { duration: 0.9, ease: 'easeOut' })
    })
    rendererRef.current = renderer
    const observer = new ResizeObserver(() => {
      // Always 2x: hairline grooves shimmer on 1x screens, and 3x adds cost but no detail.
      renderer.resize(canvas.offsetWidth, 2)
      drawRef.current(0)
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      rendererRef.current = null
    }
  }, [glow])

  // Load sequence: cut the grooves, then drop the needle.
  useEffect(() => {
    if (reduced) {
      reveal.set(1)
      needle.set(NEEDLE_START)
      drawRef.current(0)
      return
    }
    const cut = animate(reveal, 1, { duration: 1.5, delay: INTRO.record, ease: 'easeOut' })
    const drop = animate(needle, NEEDLE_START, { duration: 1, delay: INTRO.needle, ease: EASE_OUT })
    const touch = window.setTimeout(
      () => rendererRef.current?.ripple(0.9),
      (INTRO.needle + 0.7) * 1000,
    )
    return () => {
      cut.stop()
      drop.stop()
      window.clearTimeout(touch)
    }
  }, [reduced, reveal, needle])

  // Searching plays the record: the needle runs from the edge to the label.
  useEffect(() => {
    if (!scanning || reduced) return
    const pass = animate(needle, NEEDLE_END, { duration: SCAN_SECONDS - 0.2, ease: [0.45, 0, 0.6, 1] })
    return () => {
      pass.stop()
      animate(needle, NEEDLE_START, { duration: 0.9, ease: EASE_OUT })
    }
  }, [scanning, reduced, needle])

  useAnimationFrame((time, delta) => {
    if (reduced || !inView) return
    const dt = Math.min(delta, 50) / 1000
    const s = sim.current

    if (!dragging) {
      const cruise = scanning ? CRUISE * 7 : focused === null ? CRUISE : 0
      s.velocity += (cruise - s.velocity) * Math.min(1, dt * 2.4)
      rotation.set(rotation.get() + s.velocity * dt)
    }
    const loudness = Math.min(1, (scanning ? 0.75 : 0) + Math.max(0, Math.abs(s.velocity) - 0.8) * 0.12)
    s.energy += (loudness - s.energy) * Math.min(1, dt * 2)

    const now = time / 1000
    if (reveal.get() >= 1 && now > s.nextRoyalty) {
      rendererRef.current?.sendRoyalty(
        sourceOf(s.turn % societies.length, societies.length),
        scanning ? 1.5 : 3.2,
      )
      s.turn += 1
      s.nextRoyalty = now + (scanning ? 0.22 : 1.15)
    }
    drawFrame(dt)
  })

  const locate = (event: ReactPointerEvent) => {
    const box = stageRef.current!.getBoundingClientRect()
    const radius = box.width * RECORD_SCALE
    const x = (event.clientX - box.left - box.width / 2) / radius
    const y = (event.clientY - box.top - box.height / 2) / radius
    return { x, y, angle: Math.atan2(y, x) }
  }

  const onPointerMove = (event: ReactPointerEvent) => {
    if (reduced) return
    const { x, y, angle } = locate(event)
    if (dragging) {
      let delta = angle - sim.current.lastAngle
      if (delta > Math.PI) delta -= Math.PI * 2
      if (delta < -Math.PI) delta += Math.PI * 2
      sim.current.lastAngle = angle
      rotation.set(rotation.get() + delta)
      const target = Math.max(-9, Math.min(9, delta * 60))
      sim.current.velocity += (target - sim.current.velocity) * 0.35
    }
    if (event.pointerType === 'mouse') {
      pointerX.set(Math.max(-1.2, Math.min(1.2, x)))
      pointerY.set(Math.max(-1.2, Math.min(1.2, y)))
      pointerStrength.set(Math.hypot(x, y) < 1.05 ? 1 : 0)
    }
  }

  const release = () => setDragging(false)

  const focusSociety = (index: number | null) => {
    setFocused(index)
    if (index !== null) focusRadius.current = sourceOf(index, societies.length).radius
    focusStrength.set(index === null ? 0 : 1)
  }

  return (
    <div ref={stageRef} className={`relative aspect-square [perspective:1200px] ${className}`}>
      <motion.div
        className={`absolute inset-0 touch-pan-y select-none [transform-style:preserve-3d] ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        initial={{ opacity: 0, rotateX: 58, scale: 0.82, y: 60 }}
        animate={{ opacity: 1, rotateX: 0, scale: 1, y: 0 }}
        transition={{ duration: 1.5, delay: INTRO.record, ease: EASE_OUT }}
        onPointerDown={(event) => {
          if (reduced || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          sim.current.lastAngle = locate(event).angle
          setDragging(true)
        }}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => {
          pointerX.set(0)
          pointerY.set(0)
          pointerStrength.set(0)
        }}
      >
        <motion.div
          className="absolute inset-0 [transform-style:preserve-3d]"
          style={{ rotateX: tiltX, rotateY: tiltY }}
        >
          <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
          <RecordLabel rotation={rotationDeg} glow={glow} />
          <motion.ul
            aria-label="Collection societies we search"
            className="pointer-events-none absolute inset-0"
            style={{ rotate: rotationDeg, z: 28 }}
          >
            {societies.map((society, index) => (
              <SocietyNode
                key={society.name}
                society={society}
                societyCount={societyCount}
                source={sourceOf(index, societies.length)}
                rotation={rotationDeg}
                delay={INTRO.societies + index * 0.09}
                active={focused === index}
                dimmed={focused !== null && focused !== index}
                onFocusChange={(on) => focusSociety(on ? index : null)}
              />
            ))}
          </motion.ul>
          <Tonearm needle={needle} />
        </motion.div>
      </motion.div>
    </div>
  )
})
