import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useRef, type ReactNode } from 'react'

type MarqueeProps = {
  children: ReactNode
  /** Seconds for one full loop. */
  duration?: number
  reverse?: boolean
  className?: string
}

/** Endless loop that eases to a stop under the pointer instead of freezing. */
export function Marquee({ children, duration = 40, reverse = false, className = '' }: MarqueeProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const reduced = useReducedMotion()
  const hovered = useRef(false)
  const speed = useRef(1)
  const progress = useMotionValue(0)
  const x = useTransform(progress, (p) => `${(reverse ? p - 1 : -p) * 50}%`)

  useAnimationFrame((_, delta) => {
    if (reduced || !inView) return
    const dt = Math.min(delta, 50) / 1000
    speed.current += ((hovered.current ? 0 : 1) - speed.current) * Math.min(1, dt * 4)
    progress.set((progress.get() + (dt / duration) * speed.current) % 1)
  })

  return (
    <div
      ref={ref}
      className={`overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)] ${className}`}
      onPointerEnter={(event) => (hovered.current = event.pointerType === 'mouse')}
      onPointerLeave={() => (hovered.current = false)}
    >
      <motion.div className="flex w-max" style={{ x }}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </motion.div>
    </div>
  )
}
