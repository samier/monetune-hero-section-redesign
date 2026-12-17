import { animate, type MotionValue } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import mark from './assets/monetunes-mark.png'
import type { Logo } from './data'
import { LiquidScene, type LiquidMode, type LiquidSlot, type LiquidTone } from './liquidScene'
import { EASE_GLIDE } from './motionPresets'
import { inkBox, printInk } from './printInk'

export type LiquidStageHandle = {
  /** Swells the drop around one artist's photo. */
  hold: (id: string | null) => void
}

type LiquidStageProps = {
  logos: Logo[]
  mode: LiquidMode
  tone: LiquidTone
  /** 0 is the whole mark, 1 is the ring of societies. */
  open: MotionValue<number>
  /** Empty element that marks where the mark sits in the layout. */
  slot: RefObject<HTMLElement | null>
  /** Names the current step. On a change, the liquid prints the new step's line. */
  step: string
  /** Text the liquid takes over drawing: the headline, and the big line of a later step. */
  headline: RefObject<HTMLElement | null>
  line: RefObject<HTMLElement | null>
  /** Holds the later steps. Photos in it, marked with data-artist, get a rim of liquid. */
  panel: RefObject<HTMLElement | null>
  statement: RefObject<HTMLElement | null>
  /** Draws one still frame instead of animating. */
  still: boolean
  /** Tells the page whether the liquid is drawing the text, or the page has to. */
  onReady: (ready: boolean) => void
  className?: string
}

/** Lets the layout settle before a new line is measured and printed, in milliseconds. */
const INK_DELAY = 460

/** Controls sit on top of the liquid, so the pointer drop hides while it is over them. */
const CONTROLS = 'a, button, input, form, header'

export const LiquidStage = forwardRef<LiquidStageHandle, LiquidStageProps>(function LiquidStage(
  { logos, mode, tone, open, slot, step, headline, line, panel, statement, still, onReady, className = '' },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<LiquidScene | null>(null)
  const modeRef = useRef(mode)
  const stepRef = useRef(step)
  const settling = useRef(false)
  const measureRef = useRef<() => void>(() => {})

  useImperativeHandle(ref, () => ({ hold: (id) => sceneRef.current?.holdDock(id) }), [])

  useEffect(() => {
    modeRef.current = mode
    sceneRef.current?.setMode(mode)
  }, [mode])

  useEffect(() => {
    const previous = stepRef.current
    if (step === previous) return
    stepRef.current = step
    settling.current = true
    const scene = sceneRef.current
    scene?.hideInk()
    scene?.setCrowded(step !== 'idle')
    // Take the drops back at once, so none is left over the next step. The chosen photo stays for its result.
    if (previous !== 'claim' || step === 'idle') scene?.setDocks([])
    // The mark may have a new place in the layout.
    measureRef.current()
    const timer = setTimeout(() => {
      settling.current = false
      measureRef.current()
      scene?.revealInk()
    }, INK_DELAY)
    return () => clearTimeout(timer)
  }, [step])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let scene: LiquidScene
    try {
      scene = new LiquidScene({ logos, mark, tone, still })
    } catch (error) {
      // No WebGL 2: the page shows its own text and the search still works.
      console.warn('The liquid stage could not start.', error)
      onReady(false)
      return
    }
    let cancelled = false
    sceneRef.current = scene
    scene.canvas.className = 'block size-full'
    host.append(scene.canvas)
    scene.setMode(modeRef.current)
    scene.setOpen(open.get())
    scene.setCrowded(stepRef.current !== 'idle')

    const sheet = document.createElement('canvas')
    const printed = new Map<string, string>()
    let place: LiquidSlot | null = null
    let glide: ReturnType<typeof animate> | undefined
    let last = { width: 0, height: 0 }
    const moveTo = (to: LiquidSlot) => {
      const from = place
      if (from && Math.hypot(from.x - to.x, from.y - to.y, from.size - to.size) < 1) return
      glide?.stop()
      glide = animate(0, 1, {
        duration: 1,
        ease: EASE_GLIDE,
        onUpdate: (t) => {
          const mix = (a: number, b: number) => a + (b - a) * t
          place = from ? { x: mix(from.x, to.x), y: mix(from.y, to.y), size: mix(from.size, to.size) } : to
          scene.setSlot(place)
        },
      })
    }
    const measure = () => {
      const frame = host.getBoundingClientRect()
      const box = slot.current?.getBoundingClientRect()
      if (!box || !frame.width || cancelled) return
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
      if (settling.current) return
      const photos = panel.current?.querySelectorAll<HTMLElement>('[data-artist]') ?? []
      scene.setDocks(
        Array.from(photos, (photo) => {
          const round = photo.getBoundingClientRect()
          return { id: photo.dataset.artist!, x: round.left - frame.left + round.width / 2, y: round.top - frame.top + round.height / 2, r: round.width / 2 }
        }),
      )
      const current = stepRef.current === 'idle' ? headline.current : line.current
      for (const [name, source] of [['ink', current], ['statement', statement.current]] as const) {
        if (!source) continue
        const box = inkBox(source, frame)
        // Printing costs time, so skip it when nothing changed.
        const key = [source.textContent, getComputedStyle(source).fontSize, scene.inkDensity, ...Object.values(box)].join()
        if (printed.get(name) === key) continue
        printed.set(name, key)
        printInk(sheet, source, frame, box, scene.inkDensity)
        scene.setInk(name, sheet, box)
      }
    }
    measureRef.current = measure
    const resizes = new ResizeObserver(measure)
    const views = new IntersectionObserver(([entry]) => (entry.isIntersecting ? scene.start() : scene.stop()))
    const stopOpen = open.on('change', (value) => scene.setOpen(value))

    // The type has to be printed in the real font, so wait for it.
    const font = headline.current ? getComputedStyle(headline.current) : null
    const loaded = font ? document.fonts.load(`${font.fontWeight} 40px ${font.fontFamily}`) : Promise.resolve()
    Promise.resolve(loaded)
      .catch(() => {})
      .then(() => {
        if (cancelled) return
        measure()
        resizes.observe(host)
        if (slot.current) resizes.observe(slot.current)
        if (panel.current) resizes.observe(panel.current)
        views.observe(host)
        onReady(true)
      })

    // Listen on the window, so the liquid also moves while the pointer is over text.
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if ((event.target as Element).closest?.(CONTROLS)) return scene.leave()
      const frame = host.getBoundingClientRect()
      if (event.clientY > frame.bottom) return scene.leave()
      scene.point(event.clientX - frame.left, event.clientY - frame.top)
    }
    const leave = () => scene.leave()
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)

    return () => {
      cancelled = true
      glide?.stop()
      resizes.disconnect()
      views.disconnect()
      stopOpen()
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      scene.dispose()
      sceneRef.current = null
    }
  }, [logos, tone, open, slot, headline, line, panel, statement, still, onReady])

  const at = (event: ReactPointerEvent) => {
    const frame = event.currentTarget.getBoundingClientRect()
    return [event.clientX - frame.left, event.clientY - frame.top] as const
  }
  const release = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') sceneRef.current?.leave()
  }

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`touch-pan-y select-none ${className}`}
      onPointerDown={(event) => {
        if (still || event.button !== 0) return
        sceneRef.current?.press(...at(event))
        if (event.pointerType !== 'mouse') sceneRef.current?.point(...at(event))
      }}
      onPointerMove={(event) => {
        if (!still && event.pointerType !== 'mouse') sceneRef.current?.point(...at(event))
      }}
      onPointerUp={release}
      onPointerCancel={release}
    />
  )
})
