import { MotionConfig, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { SOCIETY_LOGOS, type Logo } from './data'
import { LiquidStage, type LiquidStageHandle } from './LiquidStage'
import { INTRO, rise } from './motionPresets'
import { RoyaltySearch, type SearchStatus } from './RoyaltySearch'

export type HeroSectionProps = {
  /** Asterisks mark the red word. */
  headline?: string
  description?: string
  /** Shown inside the ring of societies. Asterisks mark the red part. */
  statement?: string
  logos?: Logo[]
  /** Black or white liquid. The text follows. */
  tone?: 'dark' | 'light'
  /** Runs the real search. The liquid keeps collecting until the promise settles. */
  onSearch?: (query: string) => void | Promise<void>
  /** Where the follow-up link goes after a search. Leave out to hide it. */
  continueHref?: string
  /** Use onBookDemo to open a dialog, or demoHref for a plain link. */
  onBookDemo?: () => void
  demoHref?: string
}

/** Shortest time a search takes on screen, in milliseconds. */
const MIN_SEARCH = 2800

const demoClass =
  'font-semibold text-fg-primary underline decoration-[hsl(var(--fg-primary)/0.3)] decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-accent-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[hsl(var(--fg-primary))]'

const withRed = (text: string) =>
  text.split('*').map((part, index) =>
    index % 2 ? (
      <span key={index} className="text-accent-brand">
        {part}
      </span>
    ) : (
      part
    ),
  )

export function HeroSection({
  headline = 'Find royalties you’re *owed*.',
  description = 'Monetunes scans 200+ collection societies to find black box royalties that belong to you. Keep 100% ownership.',
  statement = 'We reconcile across *200+* societies',
  logos = SOCIETY_LOGOS,
  tone = 'dark',
  onSearch,
  continueHref,
  onBookDemo,
  demoHref = '/demo',
}: HeroSectionProps) {
  const still = useReducedMotion() ?? false
  const sectionRef = useRef<HTMLElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)
  const headlineRef = useRef<HTMLHeadingElement>(null)
  const statementRef = useRef<HTMLParagraphElement>(null)
  const stageRef = useRef<LiquidStageHandle>(null)
  const mounted = useRef(true)
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [opened, setOpened] = useState(false)
  // The page only paints its own headline when the liquid cannot.
  const [painted, setPainted] = useState(true)
  const story = !still && painted

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const open = useTransform(scrollYProgress, [0.03, 0.7], [0, story ? 1 : 0])
  const contentOpacity = useTransform(open, [0, 0.16], [1, 0])
  const contentY = useTransform(open, [0, 0.16], [0, 40])
  useMotionValueEvent(open, 'change', (value) => setOpened(value > 0.12))

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const search = async (query: string) => {
    setStatus('searching')
    try {
      await Promise.all([onSearch?.(query), new Promise((resolve) => setTimeout(resolve, MIN_SEARCH))])
      if (mounted.current) setStatus('done')
    } catch {
      if (mounted.current) setStatus('error')
    }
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
            className="absolute inset-x-0 top-5 bottom-[calc(18.5rem+30vw)] mx-auto w-[74vw] sm:bottom-[calc(15.75rem+29vw)] wide:top-7 wide:bottom-[calc(9.5rem+min(8.4vw,17svh))] wide:w-[60vw] short:inset-x-auto short:right-[7vw] short:top-5 short:bottom-5 short:w-[34vw]"
          />
          <LiquidStage
            ref={stageRef}
            logos={logos}
            tone={tone}
            mode={status === 'searching' ? 'searching' : status === 'done' ? 'done' : 'idle'}
            open={open}
            slot={slotRef}
            headline={headlineRef}
            statement={statementRef}
            still={still}
            onReady={setPainted}
            className="absolute inset-0"
          />

          <h1
            ref={headlineRef}
            className={`pointer-events-none absolute inset-x-5 bottom-[16.75rem] text-[14.4vw] font-semibold leading-[0.94] tracking-[-0.06em] sm:inset-x-8 sm:bottom-[14.25rem] wide:bottom-[8.75rem] wide:whitespace-nowrap wide:text-center wide:text-[min(8.15vw,18svh)] wide:leading-none short:bottom-auto short:right-auto short:top-6 short:w-[50vw] short:text-[min(6.9vw,17svh)] ${inkClass}`}
          >
            {withRed(headline)}
          </h1>

          <motion.div
            inert={opened}
            style={{ opacity: contentOpacity, y: contentY }}
            className="pointer-events-none absolute inset-x-5 bottom-2 grid gap-5 sm:inset-x-8 sm:bottom-4 wide:bottom-3 wide:grid-cols-[minmax(0,1fr)_minmax(0,600px)] wide:items-start wide:gap-12 short:right-auto short:w-[50vw]"
          >
            <motion.p
              {...rise(INTRO.copy)}
              className="max-w-[48ch] text-[15px] leading-relaxed text-fg-secondary sm:text-lg sm:leading-relaxed wide:text-base wide:leading-relaxed short:hidden"
            >
              {description}
            </motion.p>
            <motion.div {...rise(INTRO.search)} className="pointer-events-auto">
              <RoyaltySearch
                status={status}
                onSubmit={search}
                onType={() => stageRef.current?.pulse()}
                onReset={() => setStatus('idle')}
                continueHref={continueHref}
                aside={
                  <>
                    Label, publisher or manager?{' '}
                    {onBookDemo ? (
                      <button type="button" onClick={onBookDemo} className={demoClass}>
                        Book a demo
                      </button>
                    ) : (
                      <a href={demoHref} className={demoClass}>
                        Book a demo
                      </a>
                    )}
                  </>
                }
              />
            </motion.div>
          </motion.div>

          {story && (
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
