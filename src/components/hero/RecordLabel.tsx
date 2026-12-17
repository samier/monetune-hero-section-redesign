import { motion, type MotionValue } from 'motion/react'
import { useId } from 'react'
import mark from './assets/monetunes-mark.png'
import { LABEL_RADIUS, RECORD_SCALE } from './grooveRenderer'

type RecordLabelProps = {
  rotation: MotionValue<number>
  /** Rises each time a royalty lands. */
  glow: MotionValue<number>
}

const SIZE = LABEL_RADIUS * RECORD_SCALE * 200

/** The centre label. The print turns with the record and the mark stays upright. */
export function RecordLabel({ rotation, glow }: RecordLabelProps) {
  const pathId = useId()
  return (
    <div
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      style={{ width: `${SIZE}%`, height: `${SIZE}%` }}
    >
      <motion.div
        aria-hidden
        className="absolute -inset-[45%] rounded-full bg-[radial-gradient(closest-side,hsl(var(--accent-brand)/0.75),transparent)]"
        style={{ opacity: glow }}
      />
      <motion.div className="absolute inset-0 rounded-full bg-accent-brand" style={{ rotate: rotation }}>
        <svg viewBox="0 0 200 200" className="size-full" aria-hidden>
          <defs>
            <path id={pathId} d="M100,100 m-81,0 a81,81 0 1,1 162,0 a81,81 0 1,1 -162,0" />
          </defs>
          <circle cx="100" cy="100" r="94" fill="none" stroke="#fff" strokeOpacity="0.3" />
          <circle cx="100" cy="100" r="70" fill="none" stroke="#fff" strokeOpacity="0.3" />
          <text fill="#fff" fontSize="11.5" fontWeight="600">
            <textPath href={`#${pathId}`} textLength="500" lengthAdjust="spacing">
              Collect every royalty you’re owed  •  Keep 100% ownership  •
            </textPath>
          </text>
        </svg>
      </motion.div>
      <img
        src={mark}
        alt="Monetunes"
        draggable={false}
        className="absolute left-1/2 top-1/2 w-[38%] -translate-x-1/2 -translate-y-1/2 brightness-0 invert"
      />
    </div>
  )
}
