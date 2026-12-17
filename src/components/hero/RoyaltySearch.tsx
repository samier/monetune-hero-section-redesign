import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { EASE_OUT, INTRO, rise } from './motionPresets'

export type SearchStatus = 'idle' | 'searching' | 'done' | 'error'

type RoyaltySearchProps = {
  status: SearchStatus
  onSubmit: (query: string) => void
  onType: () => void
  onReset: () => void
  continueHref?: string
  demoHref?: string
  onBookDemo?: () => void
}

const outlineButton =
  'inline-flex h-9 items-center justify-center whitespace-nowrap rounded-sm border border-[hsl(var(--fg-primary)/0.22)] px-3.5 text-[13px] font-semibold text-fg-primary transition-colors duration-150 hover:border-[hsl(var(--fg-primary)/0.32)] hover:bg-[hsl(var(--surface-3))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--fg-primary))]'

export function RoyaltySearch({
  status,
  onSubmit,
  onType,
  onReset,
  continueHref,
  demoHref,
  onBookDemo,
}: RoyaltySearchProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const messageId = useId()
  const [query, setQuery] = useState('')
  const [invalid, setInvalid] = useState(false)
  const searching = status === 'searching'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setInvalid(true)
      inputRef.current?.focus()
      return
    }
    onSubmit(trimmed)
  }

  const artist = /spotify\.com|^spotify:/.test(query) ? 'your Spotify link' : `“${query.trim()}”`
  const view = invalid ? 'invalid' : status

  return (
    <div className="mt-8 max-w-xl" aria-busy={searching}>
      <motion.form
        {...rise(INTRO.search)}
        role="search"
        onSubmit={submit}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="group relative flex-1">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-fg-secondary transition-colors duration-200 group-focus-within:text-fg-primary"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            readOnly={searching}
            onChange={(event) => {
              setQuery(event.target.value)
              setInvalid(false)
              if (status !== 'idle') onReset()
              onType()
            }}
            placeholder="Artist name or Spotify link"
            aria-label="Artist name or Spotify link"
            aria-invalid={invalid}
            aria-describedby={messageId}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-[52px] w-full rounded-sm border border-[hsl(var(--fg-primary)/0.16)] bg-[hsl(var(--surface-1))] pl-11 pr-4 text-base text-fg-primary transition-[border-color,box-shadow] duration-200 placeholder:text-fg-secondary focus:border-accent-brand focus:shadow-[0_0_0_4px_hsl(var(--accent-brand)/0.2)] focus:outline-none"
          />
        </div>
        <motion.button
          type="submit"
          disabled={searching}
          whileTap={{ scale: 0.97 }}
          className="group/cta relative inline-flex h-[52px] items-center justify-center overflow-hidden whitespace-nowrap rounded-sm bg-accent-brand px-7 text-[15px] font-semibold text-[hsl(var(--accent-brand-fg))] transition-colors duration-150 hover:bg-[hsl(var(--accent-brand-press))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--fg-primary))]"
        >
          <span
            aria-hidden
            className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.28),transparent)] transition-transform duration-700 ease-out group-hover/cta:translate-x-[520%] motion-reduce:hidden"
          />
          {/* Both labels share one cell, so the button never changes width. */}
          <span className="grid">
            <span className={`col-start-1 row-start-1 ${searching ? 'invisible' : ''}`}>Find my royalties</span>
            <span className={`col-start-1 row-start-1 ${searching ? '' : 'invisible'}`}>Searching</span>
          </span>
        </motion.button>
      </motion.form>

      <motion.div {...rise(INTRO.aside)} id={messageId} aria-live="polite" className="mt-5 min-h-[60px] sm:min-h-9">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-fg-secondary"
          >
            {view === 'idle' && (
              <>
                <span>Label, publisher or manager?</span>
                {onBookDemo ? (
                  <button type="button" onClick={onBookDemo} className={outlineButton}>
                    Book a demo
                  </button>
                ) : (
                  <a href={demoHref} className={outlineButton}>
                    Book a demo
                  </a>
                )}
              </>
            )}
            {view === 'invalid' && (
              <span className="text-fg-primary">Enter an artist name or paste a Spotify link.</span>
            )}
            {view === 'searching' && <span>Searching for {artist}</span>}
            {view === 'error' && (
              <span className="text-fg-primary">That search didn’t go through. Please try again.</span>
            )}
            {view === 'done' && (
              <>
                <span>Next, choose your artist profile.</span>
                {continueHref && (
                  <a href={continueHref} className={outlineButton}>
                    See my free estimate
                  </a>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
