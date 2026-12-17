import { motion } from 'motion/react'
import { EASE_OUT, INTRO } from './motionPresets'

type HeroHeadlineProps = {
  /** Wrap the emphasised word in asterisks: "Find royalties you’re *owed*." */
  text: string
}

// A quiet line that breaks into a short burst of sound, then settles.
const SIGNAL =
  'M0,10 H70 C76,10 77,5 81,5 S86,15 90,15 S95,1 100,1 S105,19 110,19 S115,3 119,3 S124,15 128,15 S133,10 138,10 H200'

export function HeroHeadline({ text }: HeroHeadlineProps) {
  return (
    <h1 className="max-w-2xl text-balance text-[2.6rem] font-extrabold leading-[1.02] tracking-tight text-fg-primary min-[360px]:text-5xl sm:text-6xl lg:text-[4.1rem] xl:text-[5rem]">
      {text.split(' ').map((word, index, words) => {
        const [, emphasis, rest] = word.match(/^\*(.+)\*(.*)$/) ?? []
        return (
          <span key={index}>
            <motion.span
              className="inline-block"
              initial={{ opacity: 0, y: '0.45em', filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.8, delay: INTRO.headline + index * 0.09, ease: EASE_OUT }}
            >
              {emphasis ? (
                <>
                  <span className="relative inline-block text-accent-brand">
                    {emphasis}
                    <Underline />
                  </span>
                  {rest}
                </>
              ) : (
                word
              )}
            </motion.span>
            {index < words.length - 1 && ' '}
          </span>
        )
      })}
    </h1>
  )
}

function Underline() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 20"
      preserveAspectRatio="none"
      fill="none"
      className="absolute left-0 top-[96%] h-[0.2em] w-full overflow-visible"
    >
      <motion.path
        d={SIGNAL}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: { duration: 1.1, delay: INTRO.underline, ease: EASE_OUT },
          opacity: { duration: 0.01, delay: INTRO.underline },
        }}
      />
    </svg>
  )
}
