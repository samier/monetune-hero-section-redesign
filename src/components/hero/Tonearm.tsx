import { motion, useTransform, type MotionValue } from 'motion/react'
import { RECORD_SCALE } from './grooveRenderer'

/** Needle positions, in record radii from the centre. */
export const NEEDLE_REST = 1.12
export const NEEDLE_START = 0.965
export const NEEDLE_END = 0.34

// Geometry in the stage's 100 x 100 space.
const PIVOT = { x: 95, y: 10 }
const ARM = 52
const TO_CENTRE = Math.hypot(PIVOT.x - 50, PIVOT.y - 50)
const CENTRE_ANGLE = (Math.atan2(50 - PIVOT.y, 50 - PIVOT.x) * 180) / Math.PI

/** Law of cosines: the arm angle that puts the needle on a given groove. */
function armAngle(groove: number) {
  const reach = groove * RECORD_SCALE * 100
  const cos = (TO_CENTRE ** 2 + ARM ** 2 - reach ** 2) / (2 * TO_CENTRE * ARM)
  return CENTRE_ANGLE - (Math.acos(cos) * 180) / Math.PI
}

export function Tonearm({ needle }: { needle: MotionValue<number> }) {
  // The arm is drawn pointing down, which is 90 degrees in SVG space.
  const rotate = useTransform(needle, (groove) => armAngle(groove) - 90)

  return (
    <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ z: 46 }}>
      <svg viewBox="0 0 100 100" className="size-full overflow-visible" fill="none">
        <circle cx={PIVOT.x} cy={PIVOT.y} r="4.6" fill="#141414" stroke="#f9f9f9" strokeOpacity="0.22" strokeWidth="0.2" />
      </svg>
      <motion.div
        className="absolute inset-0"
        style={{ rotate, transformOrigin: `${PIVOT.x}% ${PIVOT.y}%` }}
      >
        <svg viewBox="0 0 100 100" className="size-full overflow-visible" fill="none">
          <g transform={`translate(${PIVOT.x} ${PIVOT.y})`}>
            <path d={`M0,-5 V${ARM - 6}`} stroke="#000" strokeOpacity="0.55" strokeWidth="1.9" transform="translate(-0.8 0.6)" />
            <path d={`M0,-5 V${ARM - 6}`} stroke="#8c8c8c" strokeWidth="0.95" />
            <path d={`M-0.2,-5 V${ARM - 6}`} stroke="#f4f4f4" strokeWidth="0.3" />
            <rect x="-1.7" y="-7.4" width="3.4" height="4.4" rx="0.6" fill="#2a2a2a" stroke="#f9f9f9" strokeOpacity="0.3" strokeWidth="0.2" />
            <circle r="2.5" fill="#222" stroke="#f9f9f9" strokeOpacity="0.4" strokeWidth="0.25" />
            <circle r="0.8" fill="#bdbdbd" />
            <path d={`M-1.25,${ARM - 7} h2.5 l0.35,6 l-1.6,1.4 l-1.6,-1.4 z`} fill="#1c1c1c" stroke="#f9f9f9" strokeOpacity="0.45" strokeWidth="0.22" />
            <circle cy={ARM - 1.4} r="0.65" fill="#d81a37" />
          </g>
        </svg>
      </motion.div>
    </motion.div>
  )
}
