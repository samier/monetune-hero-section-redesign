import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import type { Calculator } from './calculator'
import { buttonClass, fieldClass, inputClass } from './fieldStyles'
import { EASE_OUT } from './motionPresets'

type RoyaltySearchProps = {
  calculator: Calculator
  inputRef: RefObject<HTMLInputElement | null>
  onType: () => void
  /** Shown under the field until there is a message to show. */
  aside?: ReactNode
}

export function RoyaltySearch({ calculator, inputRef, onType, aside }: RoyaltySearchProps) {
  const { query, setQuery, step, busy, error } = calculator
  const messageId = useId()
  const [invalid, setInvalid] = useState(false)
  const searching = step === 'idle' && busy
  const view = invalid ? 'invalid' : searching ? 'searching' : step === 'idle' && error ? error : 'idle'
  const artist = /spotify\.com|^spotify:/.test(query) ? 'your Spotify link' : `“${query.trim()}”`

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setInvalid(true)
      inputRef.current?.focus()
      return
    }
    calculator.search(trimmed)
  }

  return (
    <div aria-busy={searching}>
      <form
        role="search"
        onSubmit={submit}
        className={fieldClass}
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
              calculator.clearError()
              onType()
            }}
            placeholder="Artist name or Spotify link"
            aria-invalid={invalid}
            aria-describedby={messageId}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className={`${inputClass} pl-11 pr-3 short:pl-10 short:pr-1`}
          />
        </label>
        <motion.button
          type="submit"
          disabled={searching}
          whileTap={{ scale: 0.97 }}
          className={buttonClass}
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

      <div id={messageId} aria-live="polite" className="flex min-h-9 items-center justify-center pt-1 text-center text-sm short:justify-start short:text-left">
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
              {view === 'no_results' && `No artist found for ${artist}. Check the spelling, or paste a Spotify link.`}
              {view === 'search_failed' && 'The search didn’t go through. Check your connection and try again.'}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
