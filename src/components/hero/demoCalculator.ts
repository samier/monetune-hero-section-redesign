import type { Artist, CalculatorApi } from './calculator'

/**
 * Made-up profiles and figures, so the whole flow can be tried without a backend.
 * Any name finds three profiles and a Spotify link finds one, as on the live site.
 * Type "no match" or "offline" to see the two search errors.
 */

const avatar = (from: string, to: string, shapes: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/>${shapes}</svg>`,
  )}`

const PROFILES = [
  {
    genres: ['dance pop', 'pop', 'electropop'],
    image: avatar('#1f8a70', '#0b2f2a', '<circle cx="48" cy="38" r="17" fill="#f3d9c4"/><path d="M14 100c2-28 16-38 34-38s32 10 34 38z" fill="#101314"/><path d="M30 36c0-16 8-22 18-22s18 6 18 22c-6-8-12-10-18-10s-12 2-18 10z" fill="#1b1411"/>'),
  },
  {
    genres: ['afrobeats', 'amapiano'],
    image: avatar('#f2a33a', '#7a2e12', '<circle cx="48" cy="48" r="30" fill="none" stroke="#2a0f08" stroke-width="10"/><circle cx="48" cy="48" r="9" fill="#2a0f08"/>'),
  },
  {
    genres: ['vaporwave'],
    image: avatar('#8f7bff', '#ff8fc7', '<circle cx="48" cy="46" r="22" fill="#fff3b8"/><path d="M0 62h96v6H0zm0 12h96v8H0z" fill="#3a2a78" opacity=".75"/>'),
  },
]

const isLink = (query: string) => /spotify\.com|^spotify:/i.test(query)
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The same artist always gets the same figure. */
const figureFor = ({ id, name }: Artist) => {
  let hash = 7
  for (const letter of `${name.toLowerCase()}${id}`) hash = (hash * 31 + letter.charCodeAt(0)) % 100_003
  return 8_000 + (hash % 41_000)
}

export const demoCalculator: CalculatorApi = {
  sample: true,
  async search(query) {
    await pause(500)
    const text = query.trim()
    if (/^offline$/i.test(text)) throw new Error('Demo of a failed search')
    if (/^no match$/i.test(text)) return []
    const name = isLink(text) ? 'Demo Artist' : text
    return PROFILES.slice(0, isLink(text) ? 1 : 3).map((profile, index) => ({ id: `demo-${index + 1}`, name, ...profile }))
  },
  async estimate(artist) {
    await pause(500)
    return { estimate: figureFor(artist), emailSent: false }
  },
}
