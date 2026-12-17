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
          signUpHref="https://app.monetunes.com/signup"
        />
        <ArtistLineup />
      </main>
    </>
  )
}
