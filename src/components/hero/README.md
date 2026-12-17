# HeroSection: the black box arena

Copy this folder into any React + Tailwind project. It brings its own images and needs two
packages: `npm i motion three` (and `npm i -D @types/three` for TypeScript).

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
| `headline` | `['Find royalties', 'you’re *owed*.']` | Two lines. Asterisks mark the red word |
| `description` | Current homepage copy | |
| `openStatement` | `We reconcile across 200+ societies` | Shown once the box has come apart |
| `calculator` | `demoCalculator` | Finds artists and works out estimates. See below |
| `signUpHref` | `/signup` | Where "Start collecting" goes |
| `onBookDemo` / `demoHref` | `/demo` | Use one: a callback for a dialog, or a link |
| `logos` | 17 society logos | Up to 17. Phones show the first ten when open |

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
In another project, copy the `:root` and `@theme` blocks from `src/index.css`. The red inside
the 3D scene is the `RED` constant in `blackBoxScene.ts`.

Copy the two `@custom-variant` lines as well. They switch between the three layouts: stacked
(any portrait screen), `short:` (phone on its side) and `wide:` (landscape tablet and desktop).
On Tailwind v3, add `wide` and `short` to `theme.extend.screens` as `raw` media queries instead.

## Files

- `HeroSection.tsx`: layout, search state and scroll story
- `BlackBox.tsx`: mounts the 3D scene and passes it pointer, scroll and search state
- `blackBoxScene.ts`: the box itself, in plain Three.js
- `stageField.ts`: the arena behind the box, drawn to its own canvas below the headline
- `glowPipeline.ts`: bloom that keeps the canvas transparent
- `HeroLine.tsx`, `RoyaltySearch.tsx`, `Marquee.tsx`: everything else on screen
- `calculator.ts`, `demoCalculator.ts`: the steps after a search, and the demo data
- `ProfileSteps.tsx`, `ArtistPortrait.tsx`: profiles on 3D blocks, email and estimate
- `fieldStyles.ts`, `richText.tsx`: shared look of fields, buttons and red words
- `data.ts`, `motionPresets.ts`: content and timing

## Behaviour

- Three.js loads separately, so the headline and search appear without waiting for it.
- Rendering stops while the hero is off screen, and resolution drops on slow devices.
- With reduced motion turned on, the box is a still image and the scroll story is skipped.
- Without WebGL, the headline and search still work.
