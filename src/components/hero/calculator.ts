import { useEffect, useRef, useState } from 'react'

export type Artist = { id: string; name: string; image?: string; genres: string[] }
export type Estimate = { estimate: number; emailSent: boolean }

/** What the hero needs from a backend. Same fields as /api/royalty-calculator on monetunes.com. */
export type CalculatorApi = {
  search: (query: string) => Promise<Artist[]>
  estimate: (artist: Artist, email: string) => Promise<Estimate>
  /** True for made-up data. The result then says so. */
  sample?: boolean
}

export type CalculatorStep = 'idle' | 'picking' | 'claim' | 'result'
export type CalculatorError = 'no_results' | 'search_failed' | 'estimate_failed'

/** Shortest time each wait takes on screen, so the stage can play it out. In milliseconds. */
const MIN_SEARCH = 2200
const MIN_ESTIMATE = 4600

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function useRoyaltyCalculator(api: CalculatorApi) {
  const [query, setQuery] = useState('')
  const [step, setStep] = useState<CalculatorStep>('idle')
  const [artists, setArtists] = useState<Artist[]>([])
  const [artist, setArtist] = useState<Artist | null>(null)
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<Estimate | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<CalculatorError | null>(null)
  // Goes up on every new request and on reset, so a late answer is ignored.
  const run = useRef(0)

  useEffect(
    () => () => {
      run.current += 1
    },
    [],
  )

  const pick = (next: Artist) => {
    setArtist(next)
    setError(null)
    setStep('claim')
  }

  const search = async (text: string) => {
    const id = ++run.current
    setBusy(true)
    setError(null)
    try {
      const [found] = await Promise.all([api.search(text), wait(MIN_SEARCH)])
      if (id !== run.current) return
      setArtists(found)
      if (!found.length) setError('no_results')
      else if (found.length === 1) pick(found[0])
      else setStep('picking')
    } catch {
      if (id === run.current) setError('search_failed')
    }
    if (id === run.current) setBusy(false)
  }

  const requestEstimate = async () => {
    if (!artist || busy) return
    const id = ++run.current
    setBusy(true)
    setError(null)
    try {
      const [answer] = await Promise.all([api.estimate(artist, email.trim()), wait(MIN_ESTIMATE)])
      if (id !== run.current) return
      setResult(answer)
      setStep('result')
    } catch {
      if (id === run.current) setError('estimate_failed')
    }
    if (id === run.current) setBusy(false)
  }

  const reset = () => {
    run.current += 1
    setQuery('')
    setArtists([])
    setArtist(null)
    setResult(null)
    setBusy(false)
    setError(null)
    setStep('idle')
  }

  return {
    query, setQuery, step, artists, artist, email, setEmail, result, busy, error,
    sample: api.sample ?? false,
    clearError: () => setError(null),
    search, pick, requestEstimate, reset,
  }
}

export type Calculator = ReturnType<typeof useRoyaltyCalculator>
