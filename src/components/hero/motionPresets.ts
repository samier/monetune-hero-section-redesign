/** Matches --mt-ease-out on monetunes.com. */
export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const

/** When each part of the load sequence starts, in seconds. */
export const INTRO = {
  headline: 0.1,
  underline: 0.75,
  copy: 0.45,
  search: 0.58,
  aside: 0.7,
  record: 0.15,
  societies: 0.95,
  needle: 1.25,
  royalties: 2.1,
} as const

export const rise = (delay: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: EASE_OUT },
})
