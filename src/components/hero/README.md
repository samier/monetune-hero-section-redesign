# HeroSection: the liquid stage

Copy this folder into any React + Tailwind project. It brings its own images and needs one
package: `npm i motion`. The liquid is plain WebGL 2, so there is no 3D library to load.

```tsx
import { HeroSection } from './components/hero'

<HeroSection
  onSearch={(query) => runSearch(query)}
  onBookDemo={() => setDemoOpen(true)}
/>
```

| Prop | Default | Notes |
| --- | --- | --- |
| `headline` | `Find royalties you’re *owed*.` | Asterisks mark the red word |
| `description` | Current homepage copy | |
| `statement` | `We reconcile across *200+* societies` | Shown inside the ring of societies |
| `tone` | `dark` | `light` swaps the black liquid for white |
| `onSearch` | none | May return a promise. The liquid collects until it settles, and a rejection shows an error |
| `continueHref` | none | Link shown after a search |
| `onBookDemo` / `demoHref` | `/demo` | Use one: a callback for a dialog, or a link |
| `logos` | 17 society logos | Up to 17. Portrait screens show the first ten |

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
- `RoyaltySearch.tsx`, `Marquee.tsx`, `data.ts`, `motionPresets.ts`: search, content and timing

## Behaviour

- The headline stays real text in the page, for search engines, screen readers and selection.
- The Monetunes and society logos are the original artwork. The liquid never bends them.
- Drawing stops while the hero is off screen, and resolution drops on slow devices.
- With reduced motion turned on, the stage is a still image and the scroll story is skipped.
- Without WebGL 2, the page shows the headline itself and the search still works.
