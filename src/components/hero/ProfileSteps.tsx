import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type Ref, type RefObject } from 'react'
import { ArtistPortrait } from './ArtistPortrait'
import type { Artist, Calculator } from './calculator'
import { buttonClass, fieldClass, inputClass, linkClass } from './fieldStyles'
import { EASE_OUT } from './motionPresets'
import { withRed } from './richText'

type ProfileStepsProps = {
  calculator: Calculator
  onReset: () => void
  signUpHref: string
  /** The big line of the current step. The stage can take over drawing it. */
  lineRef?: RefObject<HTMLParagraphElement | null>
  /** Type style of the big line, to match the hero's headline. */
  lineClassName?: string
  /** True when the stage draws the big line and the rims around the photos. */
  drawn?: boolean
  onHover?: (artist: Artist | null) => void
}

/** The first step waits for the headline to fade and the mark to move over. In seconds. */
const MAKE_ROOM = 0.42

/** The row holds three. Two rows is the most that fits the stage. */
const MAX_CHOICES = 6

const MESSAGES = [
  'Searching the catalog…',
  'Pulling streaming numbers from the top tracks…',
  'Crunching the royalty math…',
  'Preparing your estimate…',
]

const euros = (value: number) => Math.round(value).toLocaleString('en-US')

/** What happens after a search: choose a profile, leave an email, see the estimate. */
export function ProfileSteps({ calculator, onReset, signUpHref, lineRef, lineClassName = '', drawn = false, onHover }: ProfileStepsProps) {
  const { step, artists, artist, email, setEmail, result, busy, error, sample } = calculator
  const emailId = useId()
  const emailRef = useRef<HTMLInputElement>(null)
  const ownLineRef = useRef<HTMLParagraphElement>(null)
  const line = lineRef ?? ownLineRef
  const choices = artists.slice(0, MAX_CHOICES)

  // The control that was just used is gone, so move focus on with the step.
  const enter = () => (step === 'claim' ? emailRef.current : line.current)?.focus({ preventScroll: true })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    calculator.requestEstimate()
  }

  const status =
    step === 'picking'
      ? `${choices.length} artists found. Choose yours.`
      : step === 'claim' && artist
        ? busy
          ? 'Calculating your estimate.'
          : `${artist.name} selected. Enter your email to see the estimate.`
        : step === 'result' && result
          ? `Estimated streaming royalties: €${euros(result.estimate)} or more`
          : ''

  return (
    <div aria-busy={busy} className="@container">
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
      <AnimatePresence mode="wait" initial={false}>
        {step === 'picking' && (
          <Step key="picking" onEnter={enter} delay={MAKE_ROOM}>
            <Line ref={line} className={lineClassName} length={10}>
              Which one <br className="short:hidden" />
              is {withRed('*you*?')}
            </Line>
            <ul className="mt-5 grid grid-cols-3 gap-x-3 gap-y-4 sm:mt-7 sm:gap-x-6 short:mt-3">
              {choices.map((option, index) => (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => calculator.pick(option)}
                    onPointerEnter={() => onHover?.(option)}
                    onPointerLeave={() => onHover?.(null)}
                    onFocus={() => onHover?.(option)}
                    onBlur={() => onHover?.(null)}
                    className="group block w-full rounded-lg text-center outline-offset-8 focus-visible:outline-2 focus-visible:outline-[hsl(var(--fg-primary))]"
                  >
                    <Portrait artist={option} rim={!drawn} delay={(drawn ? 0.85 : 0.5) + index * 0.08} className="mx-auto w-full max-w-[168px] short:max-w-[19svh] max-sm:max-w-[13svh]" />
                    <span className="mt-3 block truncate font-semibold text-fg-primary sm:text-lg short:mt-1 short:text-sm">{option.name}</span>
                    <span className="block truncate text-[13px] text-fg-secondary sm:text-sm short:text-xs">{option.genres.slice(0, 2).join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-fg-secondary sm:mt-6 short:mt-2">
              Not listed?{' '}
              <button type="button" onClick={onReset} className={linkClass}>
                Search again
              </button>
            </p>
          </Step>
        )}

        {step === 'claim' && artist && (
          <Step key="claim" onEnter={enter} delay={artists.length === 1 ? MAKE_ROOM : 0.12}>
            <div className="flex items-center gap-4">
              <Portrait artist={artist} rim={!drawn} delay={artists.length === 1 ? 0.85 : 0.6} className="w-[clamp(60px,9.5svh,124px)] shrink-0 wide:w-[clamp(84px,14svh,132px)]" />
              <p className="min-w-0 text-sm text-fg-secondary sm:text-base">
                <span className="block truncate">{artist.genres.slice(0, 3).join(', ')}</span>
                <button type="button" onClick={onReset} disabled={busy} className={`${linkClass} mt-1 disabled:invisible`}>
                  Change artist
                </button>
              </p>
            </div>
            <Line ref={line} className={`mt-3 sm:mt-5 short:mt-1 ${lineClassName}`} length={artist.name.length}>
              {artist.name}
            </Line>
            {/* Both states share one cell, so nothing above them moves. */}
            <div className="mt-3 grid sm:mt-5 short:mt-2">
              <form onSubmit={submit} inert={busy} className={`col-start-1 row-start-1 ${busy ? 'invisible' : ''}`}>
                <label htmlFor={emailId} className="block text-[15px] text-fg-primary sm:text-lg short:text-sm">
                  Enter your email to see the estimate
                </label>
                <div className={`${fieldClass} mt-2 sm:mt-3`}>
                  <input
                    ref={emailRef}
                    id={emailId}
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    enterKeyHint="go"
                    aria-describedby={`${emailId}-note`}
                    className={`${inputClass} min-w-0 px-3 sm:flex-1`}
                  />
                  <button type="submit" className={buttonClass}>
                    Show my estimate
                  </button>
                </div>
                <p id={`${emailId}-note`} role={error ? 'alert' : undefined} className="mt-2 text-sm text-fg-secondary">
                  {error ? (
                    <>
                      That didn’t work. Try again in a moment, or{' '}
                      <a href={signUpHref} className={linkClass}>
                        sign up
                      </a>
                      .
                    </>
                  ) : sample ? (
                    'Demo: any address works, nothing is sent.'
                  ) : (
                    'You’ll see it here, and we’ll email you a copy.'
                  )}
                </p>
              </form>
              {busy && <Progress />}
            </div>
          </Step>
        )}

        {step === 'result' && artist && result && (
          <Step key="result" onEnter={enter}>
            <div className="flex items-center gap-3 sm:gap-4">
              <Portrait artist={artist} rim={!drawn} className="w-14 shrink-0 sm:w-18 short:w-12" />
              <p className="min-w-0 text-sm text-fg-secondary sm:text-lg short:text-sm">
                Estimated streaming royalties for <span className="font-semibold text-fg-primary">{artist.name}</span>
              </p>
            </div>
            <Line ref={line} className={`mt-3 tabular-nums sm:mt-5 short:mt-1 ${lineClassName}`} length={euros(result.estimate).length + 1.4}>
              <span className="text-accent-brand">€</span>
              {drawn ? euros(result.estimate) : <CountUp value={result.estimate} />}
              <span className="text-accent-brand">+</span>
            </Line>
            <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-fg-secondary sm:mt-5 sm:text-base sm:leading-relaxed short:hidden">
              Based on Spotify plays for top tracks only. Other platforms, radio and live shows aren’t counted, so you could earn more.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 sm:mt-6 short:mt-3">
              <a href={signUpHref} className={buttonClass}>
                Start collecting
              </a>
              <button type="button" onClick={onReset} className={linkClass}>
                Try another artist
              </button>
            </div>
            <p className="mt-3 text-sm text-fg-secondary short:mt-2">
              {sample
                ? 'Demo figure, not real earnings. No email was sent.'
                : result.emailSent
                  ? `Estimate sent to ${email.trim()}`
                  : 'We couldn’t send the email. Save your estimate above.'}
            </p>
          </Step>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Fades without moving, so the stage can measure the text at once. */
function Step({ children, onEnter, delay = 0 }: { children: ReactNode; onEnter: () => void; delay?: number }) {
  const entered = useRef(onEnter)
  useEffect(() => entered.current(), [])
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      transition={{ duration: 0.4, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  )
}

type LineProps = { children: ReactNode; className: string; length: number; ref: Ref<HTMLParagraphElement> }

/** One big line in the voice of the headline. Long names shrink to stay on one line. */
function Line({ children, className, length, ref }: LineProps) {
  return (
    <p
      ref={ref}
      tabIndex={-1}
      style={{ fontSize: `min(var(--line), ${(100 / (Math.max(length, 4) * 0.62)).toFixed(2)}cqw)` }}
      className={`whitespace-nowrap leading-[0.98] text-fg-primary outline-none [--line:min(15vw,9svh)] wide:[--line:min(7.6vw,14.5svh)] short:[--line:min(6vw,14svh)] ${className}`}
    >
      {children}
    </p>
  )
}

function Portrait({ artist, rim, className, delay = 0.35 }: { artist: Artist; rim: boolean; className: string; delay?: number }) {
  return (
    <span data-artist={artist.id} className={`block aspect-square ${className}`}>
      <motion.span
        className="block size-full transition-transform duration-300 ease-out group-hover:scale-[1.06]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay, ease: EASE_OUT }}
      >
        <ArtistPortrait artist={artist} rim={rim} />
      </motion.span>
    </span>
  )
}

/** The real length is unknown, so the bar slows down and waits near the end. */
function Progress() {
  const [message, setMessage] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setMessage((index) => Math.min(index + 1, MESSAGES.length - 1)), 1300)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="col-start-1 row-start-1">
      <p className="text-[15px] text-fg-primary sm:text-lg short:text-sm">{MESSAGES[message]}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[hsl(var(--fg-primary)/0.14)] sm:mt-4">
        <motion.div
          className="h-full origin-left rounded-full bg-accent-brand"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 0.94 }}
          transition={{ duration: 7, ease: [0.1, 0.7, 0.3, 1] }}
        />
      </div>
    </div>
  )
}

function CountUp({ value }: { value: number }) {
  const still = useReducedMotion() ?? false
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (still) return
    const controls = animate(0, value, {
      duration: 1.5,
      ease: EASE_OUT,
      onUpdate: (now) => {
        if (ref.current) ref.current.textContent = euros(now)
      },
    })
    return () => controls.stop()
  }, [value, still])
  return <span ref={ref}>{euros(value)}</span>
}
