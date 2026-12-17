import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { EASE_OUT } from './motionPresets'

export type SearchStatus = 'idle' | 'searching' | 'done' | 'error'

type RoyaltySearchProps = {
  status: SearchStatus
  onSubmit: (query: string) => void
  onType: () => void
  onReset: () => void
  continueHref?: string
  /** Shown under the field until there is a message to show. */
  aside?: ReactNode
}

export function RoyaltySearch({ status, onSubmit, onType, onReset, continueHref, aside }: RoyaltySearchProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const messageId = useId()
  const [query, setQuery] = useState('')
  const [invalid, setInvalid] = useState(false)
  const searching = status === 'searching'
  const view = invalid ? 'invalid' : status
  const artist = /spotify\.com|^spotify:/.test(query) ? 'your Spotify link' : `“${query.trim()}”`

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

  return (
    <div aria-busy={searching}>
      <form
        role="search"
        onSubmit={submit}
        className="flex flex-col gap-2 rounded-md border border-[hsl(var(--fg-primary)/0.18)] bg-[hsl(var(--surface-1)/0.92)] p-2 transition-[border-color,box-shadow] duration-200 focus-within:border-accent-brand focus-within:shadow-[0_0_0_4px_hsl(var(--accent-brand)/0.22)] sm:flex-row"
      >
        <label className="relative flex-1">
          <span className="sr-only">Artist name or Spotify link</span>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-fg-secondary"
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
            aria-invalid={invalid}
            aria-describedby={messageId}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-12 w-full bg-transparent pl-11 pr-3 text-base short:pl-10 short:pr-1 text-fg-primary placeholder:text-fg-secondary focus:outline-none md:h-13 xl:text-lg"
          />
        </label>
        <motion.button
          type="submit"
          disabled={searching}
          whileTap={{ scale: 0.97 }}
          className="group/cta relative inline-flex h-12 items-center justify-center overflow-hidden whitespace-nowrap rounded-sm bg-accent-brand px-5 font-semibold short:px-4 short:text-sm xl:px-6 text-[hsl(var(--accent-brand-fg))] transition-colors duration-150 hover:bg-[hsl(var(--accent-brand-press))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--fg-primary))] md:h-13"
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
      </form>

      <div id={messageId} aria-live="polite" className="flex min-h-9 items-center pt-1 text-sm">
        <AnimatePresence mode="wait" initial={false}>
          {(view !== 'idle' || aside) && (
            <motion.p
              key={view}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
            >
              {view === 'idle' && aside}
              {view === 'invalid' && 'Enter an artist name or paste a Spotify link.'}
              {view === 'searching' && `Searching for ${artist}`}
              {view === 'error' && 'That search didn’t go through. Please try again.'}
              {view === 'done' && (
                <>
                  Next, choose your artist profile.{' '}
                  {continueHref && (
                    <a
                      href={continueHref}
                      className="font-semibold underline decoration-accent-brand decoration-2 underline-offset-4 hover:decoration-[hsl(var(--fg-primary))]"
                    >
                      See my free estimate
                    </a>
                  )}
                </>
              )}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
