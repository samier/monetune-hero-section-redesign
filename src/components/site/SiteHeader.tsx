import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import logo from '../../assets/monetunes-logo.png'

const SITE = 'https://www.monetunes.com'
const APP = 'https://app.monetunes.com'

const LINKS = [
  { label: 'Pricing', href: `${SITE}/pricing` },
  { label: 'Partners', href: `${SITE}/partners` },
  { label: 'How it works', href: `${SITE}/how-it-works` },
]
const USE_CASES = [
  { label: 'For Booking Agencies', href: `${SITE}/for/booking-agencies` },
  { label: 'For Management Agencies', href: `${SITE}/for/management-agencies` },
  { label: 'For Songwriters', href: `${SITE}/for/songwriters` },
  { label: 'For Record Labels', href: `${SITE}/for/record-labels` },
  { label: 'For Producers', href: `${SITE}/for/producers` },
  { label: 'For Artists', href: `${SITE}/for/artists` },
]
const BLOG = { label: 'Blog', href: `${SITE}/blog` }
const CALCULATOR = { label: 'Free Royalty Calculator', href: `${SITE}/free-royalty-calculator` }

const navLink =
  'flex items-center gap-1 rounded-sm px-3 py-2 text-sm font-medium text-fg-secondary transition-colors duration-150 hover:text-fg-primary'

/** solid keeps the bar dark from the start, for sections that are not dark themselves. */
export function SiteHeader({ solid = false }: { solid?: boolean }) {
  const [scrolled, setScrolled] = useState(false)
  const [casesOpen, setCasesOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const casesRef = useRef<HTMLDivElement>(null)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 12))

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setCasesOpen(false)
      setMenuOpen(false)
    }
    const closeOutside = (event: PointerEvent) => {
      if (!casesRef.current?.contains(event.target as Node)) setCasesOpen(false)
    }
    window.addEventListener('keydown', close)
    window.addEventListener('pointerdown', closeOutside)
    return () => {
      window.removeEventListener('keydown', close)
      window.removeEventListener('pointerdown', closeOutside)
    }
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${
        menuOpen || solid
          ? 'border-transparent bg-canvas'
          : scrolled
          ? 'border-[hsl(var(--fg-primary)/0.1)] bg-[hsl(var(--bg-canvas)/0.94)]'
          : 'border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-6 sm:gap-6">
        <a href={SITE} className="shrink-0">
          <img src={logo} alt="Monetunes" width={150} height={28} className="h-6 w-auto min-[360px]:h-7" />
        </a>

        <nav aria-label="Main" className="hidden items-center gap-1 whitespace-nowrap xl:flex">
          {LINKS.map((link) => (
            <a key={link.label} href={link.href} className={navLink}>
              {link.label}
            </a>
          ))}
          <div ref={casesRef} className="relative">
            <button
              type="button"
              className={navLink}
              aria-expanded={casesOpen}
              onClick={() => setCasesOpen((open) => !open)}
            >
              Use Cases
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`size-3.5 transition-transform duration-200 ${casesOpen ? 'rotate-180' : ''}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <AnimatePresence>
              {casesOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="absolute left-0 top-full mt-2 grid w-[440px] grid-cols-2 gap-0.5 rounded-md border border-[hsl(var(--fg-primary)/0.12)] bg-surface-2 p-2"
                >
                  {USE_CASES.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      className="rounded-sm p-3 text-sm font-medium transition-colors duration-150 hover:bg-[hsl(var(--fg-primary)/0.06)]"
                    >
                      {link.label}
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <a href={BLOG.href} className={navLink}>
            {BLOG.label}
          </a>
          <a
            href={CALCULATOR.href}
            className="ml-1 rounded-sm border border-[hsl(var(--accent-brand)/0.3)] bg-[hsl(var(--accent-brand)/0.08)] px-2.5 py-1 text-sm font-semibold text-[hsl(351_85%_62%)] transition-colors duration-150 hover:bg-[hsl(var(--accent-brand)/0.16)]"
          >
            {CALCULATOR.label}
          </a>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <a
            href={SITE}
            className="hidden h-9 items-center rounded-sm bg-accent-brand px-3.5 text-[13px] font-semibold transition-colors duration-150 hover:bg-[hsl(var(--accent-brand-press))] xl:inline-flex"
          >
            Book a demo
          </a>
          <div className="ml-1 hidden items-center border-l border-[hsl(var(--fg-primary)/0.14)] pl-2 text-[13px] text-fg-secondary xl:flex">
            <a href={`${APP}/login`} className="rounded-sm px-3 py-2 transition-colors hover:text-fg-primary">
              Sign in
            </a>
            <a href={`${APP}/signup`} className="rounded-sm px-3 py-2 transition-colors hover:text-fg-primary">
              Sign up
            </a>
          </div>
          <a
            href={`${APP}/signup`}
            className="inline-flex h-9 items-center rounded-sm border border-[hsl(var(--fg-primary)/0.2)] px-3 text-sm font-semibold transition-colors hover:border-[hsl(var(--fg-primary)/0.4)] xl:hidden"
          >
            Sign up
          </a>
          <button
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="-mr-2.5 flex size-11 flex-col items-center justify-center gap-[7px] xl:hidden"
          >
            <motion.span className="h-0.5 w-5 rounded-full bg-current" animate={menuOpen ? { rotate: 45, y: 4.5 } : { rotate: 0, y: 0 }} />
            <motion.span className="h-0.5 w-5 rounded-full bg-current" animate={menuOpen ? { rotate: -45, y: -4.5 } : { rotate: 0, y: 0 }} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-menu"
            aria-label="Mobile"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden xl:hidden"
          >
            <div className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[hsl(var(--fg-primary)/0.1)] px-6 pb-8 pt-3">
              {[...LINKS, BLOG, CALCULATOR].map((link) => (
                <a key={link.label} href={link.href} className="block py-3 text-lg font-semibold">
                  {link.label}
                </a>
              ))}
              <p className="mt-4 text-sm text-fg-secondary">Use cases</p>
              <div className="grid sm:grid-cols-2">
                {USE_CASES.map((link) => (
                  <a key={link.label} href={link.href} className="py-2.5 text-base">
                    {link.label}
                  </a>
                ))}
              </div>
              <a href={`${APP}/login`} className="mt-5 flex h-12 items-center justify-center rounded-sm border border-[hsl(var(--fg-primary)/0.2)] font-semibold">
                Sign in
              </a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
