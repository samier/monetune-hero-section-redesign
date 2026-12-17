import {
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { BlackBox, type BlackBoxHandle } from './BlackBox'
import { useRoyaltyCalculator, type CalculatorApi } from './calculator'
import { SOCIETY_LOGOS, type Logo } from './data'
import { demoCalculator } from './demoCalculator'
import { HeroLine } from './HeroLine'
import { EASE_GLIDE, INTRO, rise } from './motionPresets'
import { ProfileSteps } from './ProfileSteps'
import { RoyaltySearch } from './RoyaltySearch'

export type HeroSectionProps = {
  /** Two lines: the first passes behind the box, the second in front. Asterisks mark the red word. */
  headline?: [string, string]
  description?: string
  /** Shown once the box has come apart. */
  openStatement?: string
  logos?: Logo[]
  /** Finds artists and works out estimates. Uses made-up demo data until you pass your own. */
  calculator?: CalculatorApi
  /** Where "Start collecting" goes. */
  signUpHref?: string
  /** Use onBookDemo to open a dialog, or demoHref for a plain link. */
  onBookDemo?: () => void
  demoHref?: string
}

const DEFAULT_HEADLINE: [string, string] = ['Find royalties', 'you’re *owed*.']

const lineClass =
  'block whitespace-nowrap text-[12.6vw] font-extrabold leading-none tracking-[-0.045em] text-fg-primary wide:text-[min(12vw,22svh)] short:text-[min(6.9vw,16svh)]'
const demoClass =
  'inline-flex h-10 items-center rounded-sm border border-[hsl(var(--fg-primary)/0.24)] bg-[hsl(var(--bg-canvas)/0.6)] px-3 text-[13px] font-semibold sm:px-4 sm:text-sm text-fg-primary transition-colors duration-150 hover:border-[hsl(var(--fg-primary)/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--fg-primary))]'

export function HeroSection({
  headline = DEFAULT_HEADLINE,
  description = 'Monetunes scans 200+ collection societies to find black box royalties that belong to you. Keep 100% ownership.',
  openStatement = 'We reconcile across 200+ societies',
  logos = SOCIETY_LOGOS,
  calculator: api = demoCalculator,
  signUpHref = '/signup',
  onBookDemo,
  demoHref = '/demo',
}: HeroSectionProps) {
  const reduced = useReducedMotion() ?? false
  const sectionRef = useRef<HTMLElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<BlackBoxHandle>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const calculator = useRoyaltyCalculator(api)
  const { step, busy } = calculator
  const engaged = step !== 'idle'
  // Scrolling must not carry off a form that is being filled in.
  const story = !reduced && !engaged
  const [opened, setOpened] = useState(false)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const open = useTransform(scrollYProgress, [0.04, 0.72], [0, story ? 1 : 0])
  // 1 once the headline and search have made way for the profile steps.
  const away = useMotionValue(0)
  const gone = () => Math.min(1, Math.max(open.get() / 0.45, away.get()))
  const lineOneX = useTransform(() => `${gone() * -110}vw`)
  const lineTwoX = useTransform(() => `${gone() * 110}vw`)
  const contentOpacity = useTransform(() => Math.max(0, 1 - open.get() / 0.18) * Math.max(0, 1 - away.get() * 2))
  const contentY = useTransform(open, [0, 0.18], [0, 50])
  const statementOpacity = useTransform(open, [0.6, 0.82], [0, 1])
  const statementY = useTransform(open, [0.6, 0.95], [60, 0])
  useMotionValueEvent(open, 'change', (value) => setOpened(value > 0.15))

  useEffect(() => {
    const controls = animate(away, engaged ? 1 : 0, { duration: reduced ? 0 : 1, ease: EASE_GLIDE })
    return () => controls.stop()
  }, [away, engaged, reduced])

  const reset = () => {
    calculator.reset()
    // The search is inert until the next render.
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
  }

  return (
    <MotionConfig reducedMotion="user">
      <section ref={sectionRef} className={`relative bg-canvas ${story ? 'h-[300svh]' : ''}`}>
        <div className="sticky top-0 h-svh min-h-[540px] wide:min-h-0 short:min-h-0 overflow-hidden">
          {/* The two lines live in one heading but sit on either side of the box. */}
          <h1>
            <motion.span
              style={{ x: lineOneX }}
              className={`${lineClass} absolute left-5 top-[5.25rem] z-[5] sm:left-8 sm:top-24 wide:top-[5.5rem] short:top-[4.25rem]`}
            >
              <HeroLine text={headline[0]} delay={INTRO.lineOne} />
            </motion.span>{' '}
            <motion.span
              style={{ x: lineTwoX }}
              className={`${lineClass} pointer-events-none absolute right-5 bottom-[21.5rem] z-20 min-[360px]:bottom-[20rem] sm:right-8 sm:bottom-[17rem] wide:bottom-[10.25rem] short:bottom-auto short:left-5 short:right-auto short:top-[calc(4.25rem+1.02em)] sm:short:left-8`}
            >
              <HeroLine text={headline[1]} delay={INTRO.lineTwo} />
            </motion.span>
          </h1>

          <div
            ref={slotRef}
            aria-hidden
            className={`absolute inset-x-0 mx-auto ${engaged ? 'top-20 h-[25svh] w-[88vw] sm:h-[36svh] wide:inset-x-auto wide:inset-y-[13svh] wide:left-[4vw] wide:h-auto wide:w-[40vw] short:bottom-3 short:h-auto' : 'top-[calc(5.25rem+9vw)] bottom-[calc(21.5rem+7vw)] w-[88vw] min-[360px]:bottom-[calc(20rem+7vw)] sm:top-[calc(6rem+9vw)] sm:bottom-[calc(17rem+6vw)] wide:top-[calc(5.5rem+min(8.8vw,16svh))] wide:bottom-[11.5rem] wide:w-[50vw]'} short:inset-x-auto short:right-4 short:top-[4.25rem] short:bottom-3 short:w-[42vw]`}
          />
          <BlackBox
            ref={boxRef}
            logos={logos}
            mode={busy ? 'searching' : step === 'result' ? 'done' : 'idle'}
            open={open}
            slot={slotRef}
            still={reduced}
            className="absolute inset-0 z-10"
          />

          <motion.div
            inert={opened || engaged}
            style={{ opacity: contentOpacity, y: contentY }}
            className="pointer-events-none absolute inset-x-5 bottom-3 z-20 grid items-end gap-5 sm:inset-x-8 wide:bottom-5 wide:grid-cols-[1fr_minmax(0,460px)_1fr] wide:gap-10 xl:wide:grid-cols-[1fr_minmax(0,580px)_1fr] short:right-auto short:w-[52vw]"
          >
            <motion.p
              {...rise(INTRO.copy)}
              className="max-w-[46ch] text-[15px] leading-relaxed text-fg-secondary sm:text-lg sm:leading-relaxed wide:max-w-[34ch] wide:pb-9 wide:text-[15px] short:hidden"
            >
              {description}
            </motion.p>
            <motion.div {...rise(INTRO.search)} className="pointer-events-auto">
              <RoyaltySearch
                calculator={calculator}
                inputRef={inputRef}
                onType={() => boxRef.current?.pulse()}
              />
            </motion.div>
            <motion.div
              {...rise(INTRO.aside)}
              className="pointer-events-auto -mt-6 flex items-center gap-2.5 whitespace-nowrap text-[13px] text-fg-secondary sm:text-sm wide:mt-0 wide:flex-col wide:items-end wide:pb-9"
            >
              <span className="max-[359px]:hidden">Label, publisher or manager?</span>
              {onBookDemo ? (
                <button type="button" onClick={onBookDemo} className={demoClass}>
                  Book a demo
                </button>
              ) : (
                <a href={demoHref} className={demoClass}>
                  Book a demo
                </a>
              )}
            </motion.div>
          </motion.div>

          <div className="pointer-events-none absolute inset-x-5 bottom-4 top-[calc(25svh+5.75rem)] z-20 flex flex-col justify-center sm:inset-x-8 sm:top-[calc(36svh+6rem)] wide:inset-x-auto wide:bottom-0 wide:right-[5vw] wide:top-16 wide:w-[min(44vw,640px)] short:bottom-0 short:right-auto short:top-16 short:w-[50vw]">
            {/* Dims the stage behind the text, so it stays readable when the light passes. */}
            <div
              aria-hidden
              className={`absolute -inset-x-[22%] -bottom-[12%] -top-[4%] bg-[radial-gradient(closest-side,hsl(var(--bg-canvas)/0.85)_45%,transparent)] transition-opacity duration-700 ${engaged ? 'opacity-100' : 'opacity-0'}`}
            />
            <div className={`relative ${engaged ? 'pointer-events-auto' : ''}`}>
              <ProfileSteps
                calculator={calculator}
                onReset={reset}
                signUpHref={signUpHref}
                lineClassName="font-extrabold tracking-[-0.045em]"
                onHover={(artist) => artist && boxRef.current?.pulse()}
              />
            </div>
          </div>

          {!reduced && (
            <motion.p
              style={{ opacity: statementOpacity, y: statementY }}
              className="pointer-events-none absolute inset-x-5 bottom-[8svh] z-20 mx-auto max-w-[12ch] text-balance text-center text-[min(11vw,12svh)] font-extrabold leading-[0.98] tracking-[-0.04em] wide:max-w-[18ch] wide:text-[min(6.6vw,12svh)] short:bottom-[5svh] short:max-w-[18ch]"
            >
              {openStatement}
            </motion.p>
          )}
          <ul className="sr-only">
            {logos.map((logo) => (
              <li key={logo.name}>{logo.name}</li>
            ))}
          </ul>
        </div>
      </section>
    </MotionConfig>
  )
}
