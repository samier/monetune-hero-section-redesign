# HeroSection: the liquid stage

Copy this folder into any React + Tailwind project. It brings its own images and needs one
package: `npm i motion`. The liquid is plain WebGL 2, so there is no 3D library to load.

```tsx
import { HeroSection } from './components/hero'

<HeroSection
  calculator={calculator}
  signUpHref="https://app.monetunes.com/signup"
  onBookDemo={() => setDemoOpen(true)}
/>
```

| Prop | Default | Notes |
| --- | --- | --- |
| `headline` | `Find royalties you’re *owed*.` | Asterisks mark the red word |
| `description` | Current homepage copy | |
| `statement` | `We reconcile across *200+* societies` | Shown inside the ring of societies |
| `tone` | `dark` | `light` swaps the black liquid for white |
| `calculator` | `demoCalculator` | Finds artists and works out estimates. See below |
| `signUpHref` | `/signup` | Where "Start collecting" goes |
| `onBookDemo` / `demoHref` | `/demo` | Use one: a callback for a dialog, or a link |
| `logos` | 17 society logos | Up to 17. Portrait screens show the first ten |

## Search flow

The steps match the live homepage: search, choose a profile, leave an email, see the estimate.
One match skips the choice. Without a `calculator` prop the hero uses `demoCalculator`, which
makes up profiles and figures and says so on screen. Any name finds three profiles and a Spotify
link finds one. Type `no match` or `offline` to see the two search errors.

To use the live endpoint, pass two functions. This sketch follows the requests the homepage
makes. It has not been run against the live API:

```ts
const post = async (body: object) => {
  const response = await fetch('/api/royalty-calculator', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json()
}

const calculator: CalculatorApi = {
  search: async (query) => (await post({ action: 'search', query })).artists ?? [],
  estimate: async (artist, email) => {
    const answer = await post({ action: 'calculate', artistId: artist.id, artistName: artist.name, name: artist.name, email })
    if (answer.estimate == null) throw new Error('No estimate')
    return answer
  },
}
```

Create the object outside the component. The live site also suggests fixes for mistyped email
addresses and sends analytics events. Neither is built here.

## Theme

Colours come from the CSS variables and Tailwind colour names monetunes.com already uses.
In another project, copy the `:root`, `.tone-light` and `@theme` blocks and the two
`@custom-variant` lines from `src/index.css`. The red liquid is the `RED` constant in
`liquidShaders.ts`, set to the same value as `--accent-brand`.

The stage sticks 4rem from the top, below a fixed 64px header.

## Files

- `HeroSection.tsx`: layout, search state and scroll story
- `LiquidStage.tsx`: mounts the liquid and passes it pointer, scroll and search state
- `liquidScene.ts`: movement of the drops, the ripples and the ring
- `liquidShaders.ts`: how the liquid looks
- `printInk.ts`: copies the headline onto the liquid, letter by letter, so ripples can bend it
- `calculator.ts`, `demoCalculator.ts`: the steps after a search, and the demo data
- `ProfileSteps.tsx`, `ArtistPortrait.tsx`: profiles, email and estimate
- `fieldStyles.ts`, `richText.tsx`: shared look of fields, buttons and red words
- `RoyaltySearch.tsx`, `Marquee.tsx`, `data.ts`, `motionPresets.ts`: search, content and timing

## Behaviour

- The headline stays real text in the page, for search engines, screen readers and selection.
- The Monetunes and society logos are the original artwork. The liquid never bends them.
- Drawing stops while the hero is off screen, and resolution drops on slow devices.
- With reduced motion turned on, the stage is a still image and the scroll story is skipped.
- Without WebGL 2, the page shows the headline itself and the search still works.
