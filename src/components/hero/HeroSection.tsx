import { MotionConfig, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { MARQUEE_LOGOS, RECORD_SOCIETIES, type Logo, type Society } from './data'
import { HeroHeadline } from './HeroHeadline'
import { Marquee } from './Marquee'
import { INTRO, rise } from './motionPresets'
import { RecordStage, SCAN_SECONDS, type RecordStageHandle } from './RecordStage'
import { RoyaltySearch, type SearchStatus } from './RoyaltySearch'

export type HeroSectionProps = {
  /** Wrap the emphasised word in asterisks. */
  headline?: string
  description?: string
  /** Societies shown on the record. Six fit best. */
  societies?: Society[]
  societyCount?: number
  logos?: Logo[]
  /** Runs the real search. The record keeps playing until the promise settles. */
  onSearch?: (query: string) => void | Promise<void>
  /** Where the follow-up link goes after a search. Leave out to hide it. */
  continueHref?: string
  /** Use onBookDemo to open a dialog, or demoHref for a plain link. */
  onBookDemo?: () => void
  demoHref?: string
}

export function HeroSection({
  headline = 'Find royalties you’re *owed*.',
  description = 'Monetunes scans 200+ collection societies to find black box royalties that belong to you. Keep 100% ownership.',
  societies = RECORD_SOCIETIES,
  societyCount = 200,
  logos = MARQUEE_LOGOS,
  onSearch,
  continueHref,
  onBookDemo,
  demoHref = '/demo',
}: HeroSectionProps) {
  const recordRef = useRef<RecordStageHandle>(null)
  const [status, setStatus] = useState<SearchStatus>('idle')
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const search = async (query: string) => {
    setStatus('searching')
    try {
      // Let the needle finish its pass even when the search returns at once.
      await Promise.all([
        onSearch?.(query),
        new Promise((resolve) => setTimeout(resolve, SCAN_SECONDS * 1000)),
      ])
      if (mounted.current) setStatus('done')
    } catch {
      if (mounted.current) setStatus('error')
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative overflow-hidden bg-canvas">
        <div className="mx-auto flex w-full max-w-7xl flex-col px-6 lg:min-h-svh">
          <div className="grid flex-1 items-center pt-28 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-8 lg:pt-20">
            <div className="relative z-10">
              <HeroHeadline text={headline} />
              <motion.p
                {...rise(INTRO.copy)}
                className="mt-7 max-w-[46ch] text-base leading-relaxed text-fg-secondary md:text-lg"
              >
                {description}
              </motion.p>
              <RoyaltySearch
                status={status}
                onSubmit={search}
                onType={() => recordRef.current?.ripple()}
                onReset={() => setStatus('idle')}
                continueHref={continueHref}
                onBookDemo={onBookDemo}
                demoHref={demoHref}
              />
            </div>

            {/* Below lg the record rises from behind the logo strip. From lg it is shown whole. */}
            <div className="-mx-6 mt-4 h-[min(84vw,520px)] overflow-hidden [mask-image:linear-gradient(#000_78%,transparent)] lg:mx-0 lg:mt-0 lg:h-auto lg:overflow-visible lg:[mask-image:none]">
              <RecordStage
                ref={recordRef}
                societies={societies}
                societyCount={societyCount}
                scanning={status === 'searching'}
                className="mx-auto w-[min(100vw,620px)] lg:-mr-6 lg:ml-auto lg:w-[min(100%+1.5rem,100svh-15rem)] lg:min-w-[440px] 2xl:-mr-20 2xl:w-[min(116%,100svh-15rem)]"
              />
            </div>
          </div>

          <motion.div
            {...rise(INTRO.needle)}
            className="relative z-10 border-t border-[hsl(var(--fg-primary)/0.1)] pb-8 pt-6"
          >
            <p className="text-sm text-fg-secondary">We reconcile across {societyCount}+ societies</p>
            <Marquee className="mt-2">
              {logos.map((logo) => (
                <div key={logo.name} className="flex h-16 w-[148px] items-center justify-center md:w-[178px]">
                  <img
                    src={logo.src}
                    alt={logo.name}
                    decoding="async"
                    className="max-h-full max-w-[70%] object-contain opacity-60 brightness-0 invert transition-opacity duration-200 hover:opacity-100"
                  />
                </div>
              ))}
            </Marquee>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  )
}
