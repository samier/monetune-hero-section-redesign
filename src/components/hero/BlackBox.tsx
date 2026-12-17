import { animate, type MotionValue } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import mark from './assets/monetunes-mark.png'
import type { BlackBoxScene, BoxMode, BoxSlot } from './blackBoxScene'
import type { Logo } from './data'
import { EASE_GLIDE } from './motionPresets'

export type BlackBoxHandle = {
  /** Sends a wave through the box, e.g. when an artist is hovered. */
  pulse: () => void
}

type BlackBoxProps = {
  logos: Logo[]
  mode: BoxMode
  /** 0 is closed, 1 is fully apart. */
  open: MotionValue<number>
  /** Empty element that marks where the closed box sits in the layout. */
  slot: RefObject<HTMLElement | null>
  /** Draws one still frame instead of animating. */
  still: boolean
  className?: string
}

/** Mounts the WebGL scene. Three.js loads separately, so the text never waits for it. */
export const BlackBox = forwardRef<BlackBoxHandle, BlackBoxProps>(function BlackBox(
  { logos, mode, open, slot, still, className = '' },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const arenaRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<BlackBoxScene | null>(null)
  const modeRef = useRef(mode)

  useImperativeHandle(ref, () => ({ pulse: () => sceneRef.current?.pulse() }), [])

  useEffect(() => {
    modeRef.current = mode
    sceneRef.current?.setMode(mode)
  }, [mode])

  useEffect(() => {
    const host = hostRef.current
    const arena = arenaRef.current
    if (!host || !arena) return
    let cancelled = false
    let cleanUp = () => {}

    Promise.all([import('./blackBoxScene'), import('./stageField')])
      .then(([{ BlackBoxScene }, { StageField }]) => {
        if (cancelled) return
        const field = new StageField()
        field.canvas.className = 'block size-full'
        arena.append(field.canvas)
        const scene = new BlackBoxScene({ logos, mark, still, onFrame: (frame) => field.render(frame) })
        sceneRef.current = scene
        scene.canvas.className = 'block size-full'
        host.append(scene.canvas)
        scene.setMode(modeRef.current)
        scene.setOpen(open.get())

        let place: BoxSlot | null = null
        let glide: ReturnType<typeof animate> | undefined
        let last = { width: 0, height: 0 }
        const moveTo = (to: BoxSlot) => {
          const from = place
          if (!from || Math.hypot(from.x - to.x, from.y - to.y, from.size - to.size) < 1) return
          const mix = (a: number, b: number, t: number) => a + (b - a) * t
          glide?.stop()
          glide = animate(0, 1, {
            duration: 1.1,
            ease: EASE_GLIDE,
            onUpdate: (t) => {
              place = { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), size: mix(from.size, to.size, t) }
              scene.setSlot(place)
            },
          })
        }
        const measure = () => {
          const frame = host.getBoundingClientRect()
          const box = slot.current?.getBoundingClientRect()
          if (!box || !frame.width) return
          const to = {
            x: box.left - frame.left + box.width / 2,
            y: box.top - frame.top + box.height / 2,
            size: Math.min(box.width, box.height),
          }
          // A new stage size jumps to its place. A new step in the layout glides there.
          if (still || frame.width !== last.width || frame.height !== last.height) {
            glide?.stop()
            place = to
            last = { width: frame.width, height: frame.height }
            scene.resize(frame.width, frame.height, to)
          } else moveTo(to)
        }
        measure()
        const resizes = new ResizeObserver(measure)
        resizes.observe(host)
        if (slot.current) resizes.observe(slot.current)
        const views = new IntersectionObserver(([entry]) =>
          entry.isIntersecting ? scene.start() : scene.stop(),
        )
        views.observe(host)
        const stopOpen = open.on('change', (value) => scene.setOpen(value))

        // Listen on the window so the box still reacts when the pointer is over text.
        const move = (event: PointerEvent) => {
          if (event.pointerType !== 'mouse') return
          const frame = host.getBoundingClientRect()
          scene.point(event.clientX - frame.left, event.clientY - frame.top)
        }
        const leave = () => scene.leave()
        window.addEventListener('pointermove', move, { passive: true })
        document.documentElement.addEventListener('pointerleave', leave)

        cleanUp = () => {
          glide?.stop()
          resizes.disconnect()
          views.disconnect()
          stopOpen()
          window.removeEventListener('pointermove', move)
          document.documentElement.removeEventListener('pointerleave', leave)
          scene.dispose()
          field.dispose()
          sceneRef.current = null
        }
      })
      .catch((error: unknown) => {
        // No WebGL: the headline and search still work without the box.
        console.warn('The 3D box could not start.', error)
      })

    return () => {
      cancelled = true
      cleanUp()
    }
  }, [logos, open, slot, still])

  const lastPoint = useRef<{ x: number; y: number } | null>(null)
  const release = (event: ReactPointerEvent) => {
    lastPoint.current = null
    sceneRef.current?.grab(false)
    if (event.pointerType !== 'mouse') sceneRef.current?.leave()
  }
  const touch = (event: ReactPointerEvent) => {
    const frame = event.currentTarget.getBoundingClientRect()
    sceneRef.current?.point(event.clientX - frame.left, event.clientY - frame.top)
  }

  return (
    <>
      {/* Fades out at the bottom, so the arena melts into the next section. */}
      <div
        ref={arenaRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 after:absolute after:inset-x-0 after:bottom-0 after:h-[18svh] after:bg-linear-to-t after:from-canvas after:to-transparent"
      />
      <div
        ref={hostRef}
        aria-hidden
        className={`cursor-grab touch-pan-y select-none active:cursor-grabbing ${className}`}
        onPointerDown={(event) => {
          if (still || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          lastPoint.current = { x: event.clientX, y: event.clientY }
          sceneRef.current?.grab(true)
          // A finger opens the box where it touches, as the mouse does on hover.
          if (event.pointerType !== 'mouse') touch(event)
        }}
        onPointerMove={(event) => {
          const last = lastPoint.current
          if (!last) return
          if (event.pointerType !== 'mouse') touch(event)
          sceneRef.current?.drag(event.clientX - last.x, event.clientY - last.y)
          lastPoint.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={release}
        onPointerCancel={release}
      />
    </>
  )
})
