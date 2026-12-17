import { HeroSection } from './components/hero'
import { ArtistLineup } from './components/site/ArtistLineup'
import { SiteHeader } from './components/site/SiteHeader'

export default function App() {
  return (
    <>
      <SiteHeader solid />
      <main>
        <HeroSection
          demoHref="https://www.monetunes.com"
          continueHref="https://www.monetunes.com/free-royalty-calculator"
        />
        <ArtistLineup />
      </main>
    </>
  )
}
