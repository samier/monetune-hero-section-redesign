/** Matches --mt-ease-out on monetunes.com. */
export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const

/** For moving the stage between steps. */
export const EASE_GLIDE = [0.65, 0, 0.1, 1] as const

/** When each part of the load sequence starts, in seconds. */
export const INTRO = { copy: 1.15, search: 1.25 } as const

export const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: EASE_OUT },
})
