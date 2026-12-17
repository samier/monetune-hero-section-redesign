import { motion } from 'motion/react'
import type { Artist } from './calculator'
import { EASE_EXPO } from './motionPresets'

type ArtistPortraitProps = {
  artist: Artist
  /** Not used by this look. Kept so every stage takes the same props. */
  rim?: boolean
}

/** Half the width of the block. The wrapper is a container, so this follows its size. */
const HALF = '39cqw'

const faceClass =
  'absolute inset-0 rounded-[9%] border border-[hsl(var(--fg-primary)/0.1)] [backface-visibility:hidden]'

const SIDES = [
  { turn: 'rotateY(90deg)', look: 'bg-[linear-gradient(100deg,#070708,#1b1b1e_55%,#0a0a0b)]' },
  { turn: 'rotateY(-90deg)', look: 'bg-[linear-gradient(80deg,#1f1f23,#0b0b0c)]' },
  { turn: 'rotateX(90deg)', look: 'bg-[linear-gradient(170deg,#4a4a52,#1a1a1d_60%)]' },
  { turn: 'rotateY(180deg)', look: 'bg-[#0c0c0d]' },
]

/** The artist's photo on one of the box's blocks. The block turns in, then faces you on hover. */
export function ArtistPortrait({ artist }: ArtistPortraitProps) {
  return (
    <span className="@container relative grid size-full place-items-center [perspective:260cqw]">
      {/* The red light inside the box, spilling out behind the block. */}
      <span
        aria-hidden
        className="absolute inset-[4%] rounded-[14%] bg-accent-brand opacity-45 blur-[14cqw] transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
      />
      <motion.span
        className="relative block size-[78%] [transform-style:preserve-3d]"
        initial={{ rotateY: -200, rotateX: -50 }}
        animate={{ rotateY: 0, rotateX: 0 }}
        transition={{ duration: 1.1, delay: 0.1, ease: EASE_EXPO }}
      >
        <span className="block size-full transition-transform duration-500 ease-out [transform-style:preserve-3d] [transform:rotateX(-16deg)_rotateY(-26deg)] group-hover:[transform:rotateX(0deg)_rotateY(0deg)_scale(1.06)] group-focus-visible:[transform:rotateX(0deg)_rotateY(0deg)_scale(1.06)]">
          {SIDES.map(({ turn, look }) => (
            <span key={turn} aria-hidden className={`${faceClass} ${look}`} style={{ transform: `${turn} translateZ(${HALF})` }} />
          ))}
          <span className={`${faceClass} bg-[#0c0c0d] p-[7%]`} style={{ transform: `translateZ(${HALF})` }}>
            <span className="relative block size-full overflow-hidden rounded-[6%]">
              {artist.image ? (
                <img src={artist.image} alt="" draggable={false} className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center bg-[hsl(var(--surface-3))] text-2xl font-extrabold text-fg-secondary">
                  {artist.name.charAt(0).toUpperCase()}
                </span>
              )}
              {/* Clear coat, as on the blocks. */}
              <span
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.3),transparent_32%,transparent_70%,rgb(0_0_0/0.35))]"
              />
            </span>
          </span>
        </span>
      </motion.span>
    </span>
  )
}
