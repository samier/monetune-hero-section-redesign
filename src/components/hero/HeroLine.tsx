import { motion } from 'motion/react'
import { EASE_EXPO, INTRO } from './motionPresets'

/** --accent-brand, written out because colour animation needs a real value. */
const RED = 'hsl(351 78% 47%)'

type HeroLineProps = {
  /** Wrap the emphasised word in asterisks. */
  text: string
  delay: number
}

/** One line of the headline. Words rise out of a mask, and the emphasised one ignites with the box. */
export function HeroLine({ text, delay }: HeroLineProps) {
  return text.split(' ').map((word, index, words) => {
    const [, emphasis, rest] = word.match(/^\*(.+)\*(.*)$/) ?? []
    return (
      <span key={index}>
        {/* Padding keeps descenders inside the mask. */}
        <span className="-mx-[0.06em] -mb-[0.24em] -mt-[0.08em] inline-block overflow-hidden px-[0.06em] pb-[0.24em] pt-[0.08em] align-bottom">
          <motion.span
            className="inline-block origin-bottom-left"
            initial={{ y: '118%', rotate: 7 }}
            animate={{ y: 0, rotate: 0 }}
            transition={{ duration: 1.25, delay: delay + index * 0.1, ease: EASE_EXPO }}
          >
            {emphasis ? (
              <>
                <motion.span
                  initial={{ color: 'hsl(0 0% 98%)' }}
                  animate={{ color: ['hsl(0 0% 98%)', RED, 'hsl(351 40% 72%)', RED] }}
                  transition={{ duration: 0.6, delay: INTRO.ignite, times: [0, 0.2, 0.4, 1] }}
                >
                  {emphasis}
                </motion.span>
                {rest}
              </>
            ) : (
              word
            )}
          </motion.span>
        </span>
        {index < words.length - 1 && ' '}
      </span>
    )
  })
}
