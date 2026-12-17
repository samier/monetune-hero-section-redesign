import { MotionConfig, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useRoyaltyCalculator, type CalculatorApi } from './calculator'
import { SOCIETY_LOGOS, type Logo } from './data'
import { demoCalculator } from './demoCalculator'
import { linkClass } from './fieldStyles'
import { LiquidStage, type LiquidStageHandle } from './LiquidStage'
import { EASE_OUT, INTRO, rise } from './motionPresets'
import { ProfileSteps } from './ProfileSteps'
import { withRed } from './richText'
import { RoyaltySearch } from './RoyaltySearch'

export type HeroSectionProps = {
  /** Asterisks mark the red word. */
  headline?: string
  description?: string
  /** Shown inside the ring of societies. Asterisks mark the red part. */
  statement?: string
  logos?: Logo[]
  /** Black or white liquid. The text follows. */
  tone?: 'dark' | 'light'
  /** Finds artists and works out estimates. Uses made-up demo data until you pass your own. */
  calculator?: CalculatorApi
  /** Where "Start collecting" goes. */
  signUpHref?: string
  /** Use onBookDemo to open a dialog, or demoHref for a plain link. */
  onBookDemo?: () => void
  demoHref?: string
}

export function HeroSection({
  headline = 'Find royalties you’re *owed*.',
  description = 'Monetunes scans 200+ collection societies to find black box royalties that belong to you. Keep 100% ownership.',
  statement = 'We reconcile across *200+* societies',
  logos = SOCIETY_LOGOS,
  tone = 'dark',
  calculator: api = demoCalculator,
  signUpHref = '/signup',
  onBookDemo,
  demoHref = '/demo',
}: HeroSectionProps) {
  const still = useReducedMotion() ?? false
  const sectionRef = useRef<HTMLElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const headlineRef = useRef<HTMLHeadingElement>(null)
  const statementRef = useRef<HTMLParagraphElement>(null)
  const stageRef = useRef<LiquidStageHandle>(null)
  const lineRef = useRef<HTMLParagraphElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const calculator = useRoyaltyCalculator(api)
  const { step, busy } = calculator
  const engaged = step !== 'idle'
  const [opened, setOpened] = useState(false)
  // The page only paints its own headline when the liquid cannot.
  const [painted, setPainted] = useState(true)
  // Scrolling must not carry off a form that is being filled in.
  const story = !still && painted && !engaged

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const open = useTransform(scrollYProgress, [0.03, 0.7], [0, story ? 1 : 0])
  // 1 once the search has made way for the profile steps.
  const away = useMotionValue(0)
  const contentOpacity = useTransform(() => Math.max(0, 1 - open.get() / 0.16) * (1 - away.get()))
  const contentY = useTransform(open, [0, 0.16], [0, 40])
  useMotionValueEvent(open, 'change', (value) => setOpened(value > 0.12))

  useEffect(() => {
    const controls = animate(away, engaged ? 1 : 0, { duration: still ? 0 : 0.35, delay: engaged || still ? 0 : 0.35, ease: EASE_OUT })
    return () => controls.stop()
  }, [away, engaged, still])

  const reset = () => {
    calculator.reset()
    // The search is inert until the next render.
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }))
  }

  const inkClass = painted ? '[-webkit-text-fill-color:transparent]' : ''

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={sectionRef}
        className={`relative px-1.5 pb-1.5 pt-16 sm:px-2 sm:pb-2 ${story ? 'h-[300svh]' : ''}`}
      >
        {/* The stage is a pool set into the page. It sticks just below the site header. */}
        <div className={`${tone === 'light' ? 'tone-light ' : ''}sticky top-16 h-[calc(100svh-4.5rem)] min-h-[500px] overflow-hidden rounded-[24px] bg-canvas text-fg-primary sm:rounded-[36px] wide:min-h-0 short:min-h-0`}>
          <div
            ref={slotRef}
            aria-hidden
            className={`absolute inset-x-0 top-5 mx-auto ${engaged ? 'h-[27svh] w-[74vw] sm:h-[38svh] wide:inset-x-auto wide:inset-y-10 wide:left-[5vw] wide:h-auto wide:w-[38vw] short:h-auto' : 'bottom-[calc(18.5rem+30vw)] w-[74vw] sm:bottom-[calc(15.75rem+29vw)] wide:top-7 wide:bottom-[calc(9.5rem+min(8.4vw,17svh))] wide:w-[60vw]'} short:inset-x-auto short:right-[7vw] short:top-5 short:bottom-5 short:w-[34vw]`}
          />
          <LiquidStage
            ref={stageRef}
            logos={logos}
            tone={tone}
            mode={busy ? 'searching' : step === 'result' ? 'done' : 'idle'}
            open={open}
            slot={slotRef}
            step={step}
            headline={headlineRef}
            line={lineRef}
            panel={panelRef}
            statement={statementRef}
            still={still}
            onReady={setPainted}
            className="absolute inset-0"
          />

          <motion.h1
            ref={headlineRef}
            style={painted ? undefined : { opacity: contentOpacity }}
            className={`pointer-events-none absolute inset-x-5 bottom-[16.75rem] text-[14.4vw] font-semibold leading-[0.94] tracking-[-0.06em] sm:inset-x-8 sm:bottom-[14.25rem] wide:bottom-[8.75rem] wide:whitespace-nowrap wide:text-center wide:text-[min(8.15vw,18svh)] wide:leading-none short:bottom-auto short:right-auto short:top-6 short:w-[50vw] short:text-[min(6.9vw,17svh)] ${inkClass}`}
          >
            {withRed(headline)}
          </motion.h1>

          <motion.div
            inert={opened || engaged}
            style={{ opacity: contentOpacity, y: contentY }}
            className="pointer-events-none absolute inset-x-5 bottom-2 grid gap-5 sm:inset-x-8 sm:bottom-4 wide:bottom-3 wide:grid-cols-[minmax(0,1fr)_minmax(0,600px)] wide:items-start wide:gap-12 short:right-auto short:w-[50vw]"
          >
            <motion.p
              {...rise(INTRO.copy)}
              className="max-w-[48ch] text-[15px] leading-relaxed text-fg-secondary sm:text-lg sm:leading-relaxed wide:text-base wide:leading-relaxed short:hidden"
            >
              {description}
            </motion.p>
            <motion.div {...rise(INTRO.search)} className={engaged ? '' : 'pointer-events-auto'}>
              <RoyaltySearch
                calculator={calculator}
                inputRef={inputRef}
                onType={() => stageRef.current?.pulse()}
                aside={
                  <>
                    Label, publisher or manager?{' '}
                    {onBookDemo ? (
                      <button type="button" onClick={onBookDemo} className={linkClass}>
                        Book a demo
                      </button>
                    ) : (
                      <a href={demoHref} className={linkClass}>
                        Book a demo
                      </a>
                    )}
                  </>
                }
              />
            </motion.div>
          </motion.div>

          <div
            className="pointer-events-none absolute inset-x-5 bottom-4 top-[calc(27svh+1.75rem)] flex flex-col justify-center sm:inset-x-8 sm:top-[calc(38svh+2rem)] wide:inset-x-auto wide:inset-y-0 wide:right-[5vw] wide:w-[min(44vw,640px)] short:inset-y-0 short:right-auto short:w-[50vw]"
          >
            <div ref={panelRef} className={engaged ? 'pointer-events-auto' : ''}>
              <ProfileSteps
                calculator={calculator}
                onReset={reset}
                signUpHref={signUpHref}
                lineRef={lineRef}
                lineClassName={`font-semibold tracking-[-0.06em] ${inkClass}`}
                drawn={painted}
                onHover={(artist) => stageRef.current?.hold(artist?.id ?? null)}
              />
            </div>
          </div>

          {!still && painted && (
            <p
              ref={statementRef}
              className={`pointer-events-none absolute inset-x-0 top-[53%] mx-auto max-w-[9ch] -translate-y-1/2 text-center text-[9vw] font-semibold leading-[0.95] tracking-[-0.055em] wide:max-w-[13ch] wide:text-[min(6.4vw,12svh)] short:max-w-[13ch] short:text-[10.5svh] ${inkClass}`}
            >
              {withRed(statement)}
            </p>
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
