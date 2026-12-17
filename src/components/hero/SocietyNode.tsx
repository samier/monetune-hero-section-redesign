import { animate, motion, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { Society } from './data'
import { RECORD_SCALE, type Source } from './grooveRenderer'
import { EASE_OUT } from './motionPresets'

type SocietyNodeProps = {
  society: Society
  societyCount: number
  source: Source
  /** Record rotation in degrees. The node counter-rotates to stay upright. */
  rotation: MotionValue<number>
  delay: number
  active: boolean
  dimmed: boolean
  onFocusChange: (focused: boolean) => void
}

export function SocietyNode({
  society,
  societyCount,
  source,
  rotation,
  delay,
  active,
  dimmed,
  onFocusChange,
}: SocietyNodeProps) {
  const upright = useTransform(rotation, (degrees) => -degrees)
  const left = 50 + Math.cos(source.angle) * source.radius * RECORD_SCALE * 100
  const top = 50 + Math.sin(source.angle) * source.radius * RECORD_SCALE * 100

  return (
    <li className="absolute size-[14%]" style={{ left: `${left - 7}%`, top: `${top - 7}%` }}>
      <motion.div className="relative size-full" style={{ rotate: upright }}>
        <motion.div
          className="size-full"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay, ease: EASE_OUT }}
        >
          <motion.div
            className={`pointer-events-auto flex size-full items-center justify-center rounded-full border bg-[hsl(var(--surface-1))] transition-[border-color,box-shadow] duration-300 ${
              active
                ? 'border-accent-brand shadow-[0_0_0_5px_hsl(var(--accent-brand)/0.18)]'
                : 'border-[hsl(var(--fg-primary)/0.2)] shadow-[0_0_0_5px_rgb(14_14_14)]'
            }`}
            animate={{ scale: active ? 1.14 : 1 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && onFocusChange(true)}
            onPointerLeave={() => onFocusChange(false)}
          >
            {society.logo ? (
              <img
                src={society.logo}
                alt={society.name}
                draggable={false}
                className={`h-auto transition-opacity duration-300 ${dimmed ? 'opacity-40' : ''}`}
                style={{ width: `${(society.logoScale ?? 0.6) * 100}%` }}
              />
            ) : (
              <CountUp to={societyCount} delay={delay} label={society.name} />
            )}
          </motion.div>
        </motion.div>

        <motion.div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-full z-10 mt-3 whitespace-nowrap rounded-sm bg-[hsl(var(--fg-primary))] px-2.5 py-1.5 text-center text-xs font-semibold text-[hsl(var(--bg-canvas))]"
          style={{ x: '-50%' }}
          initial={false}
          animate={{ opacity: active ? 1 : 0, y: active ? 0 : -6 }}
          transition={{ duration: 0.2 }}
        >
          {society.name}
          <span className="ml-1.5 font-normal opacity-70">{society.territory}</span>
        </motion.div>
      </motion.div>
    </li>
  )
}

function CountUp({ to, delay, label }: { to: number; delay: number; label: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced) return
    const controls = animate(0, to, {
      duration: 1.6,
      delay,
      ease: EASE_OUT,
      onUpdate: (value) => {
        if (ref.current) ref.current.textContent = `${Math.round(value)}+`
      },
    })
    return () => controls.stop()
  }, [to, delay, reduced])

  return (
    <>
      <span className="sr-only">{label}</span>
      <span
        ref={ref}
        aria-hidden
        className="text-sm font-bold tabular-nums tracking-tight text-accent-brand sm:text-xl lg:text-[22px]"
      >
        {to}+
      </span>
    </>
  )
}
