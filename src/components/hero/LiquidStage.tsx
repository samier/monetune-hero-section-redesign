import type { MotionValue } from 'motion/react'
import { forwardRef, useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import mark from './assets/monetunes-mark.png'
import type { Logo } from './data'
import { LiquidScene, type LiquidMode, type LiquidTone } from './liquidScene'
import { printInk } from './printInk'

export type LiquidStageHandle = {
  /** Sends one beat through the liquid, e.g. on each keystroke. */
  pulse: () => void
}

type LiquidStageProps = {
  logos: Logo[]
  mode: LiquidMode
  tone: LiquidTone
  /** 0 is the whole mark, 1 is the ring of societies. */
  open: MotionValue<number>
  /** Empty element that marks where the mark sits in the layout. */
  slot: RefObject<HTMLElement | null>
  /** Text the liquid takes over drawing. */
  headline: RefObject<HTMLElement | null>
  statement: RefObject<HTMLElement | null>
  /** Draws one still frame instead of animating. */
  still: boolean
  /** Tells the page whether the liquid is drawing the text, or the page has to. */
  onReady: (ready: boolean) => void
  className?: string
}

/** Controls sit on top of the liquid, so the pointer drop hides while it is over them. */
const CONTROLS = 'a, button, input, form, header'

export const LiquidStage = forwardRef<LiquidStageHandle, LiquidStageProps>(function LiquidStage(
  { logos, mode, tone, open, slot, headline, statement, still, onReady, className = '' },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<LiquidScene | null>(null)
  const modeRef = useRef(mode)

  useImperativeHandle(ref, () => ({ pulse: () => sceneRef.current?.pulse() }), [])

  useEffect(() => {
    modeRef.current = mode
    sceneRef.current?.setMode(mode)
  }, [mode])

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

    const sheet = document.createElement('canvas')
    const measure = () => {
      const frame = host.getBoundingClientRect()
      const box = slot.current?.getBoundingClientRect()
      if (!box || !frame.width || cancelled) return
      scene.resize(frame.width, frame.height, {
        x: box.left - frame.left + box.width / 2,
        y: box.top - frame.top + box.height / 2,
        size: Math.min(box.width, box.height),
      })
      for (const [name, source] of [['ink', headline.current], ['statement', statement.current]] as const) {
        if (!source) continue
        printInk(sheet, source, frame, scene.inkDensity)
        scene.setInk(name, sheet)
      }
    }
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
      resizes.disconnect()
      views.disconnect()
      stopOpen()
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      scene.dispose()
      sceneRef.current = null
    }
  }, [logos, tone, open, slot, headline, statement, still, onReady])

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
