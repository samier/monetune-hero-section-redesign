# HeroSection: the black box arena

Copy this folder into any React + Tailwind project. It brings its own images and needs two
packages: `npm i motion three` (and `npm i -D @types/three` for TypeScript).

```tsx
import { HeroSection } from './components/hero'

<HeroSection
  onSearch={(query) => runSearch(query)}
  onBookDemo={() => setDemoOpen(true)}
/>
```

| Prop | Default | Notes |
| --- | --- | --- |
| `headline` | `['Find royalties', 'you’re *owed*.']` | Two lines. Asterisks mark the red word |
| `description` | Current homepage copy | |
| `openStatement` | `We reconcile across 200+ societies` | Shown once the box has come apart |
| `onSearch` | none | May return a promise. The box works until it settles, and a rejection shows an error |
| `continueHref` | none | Link shown after a search |
| `onBookDemo` / `demoHref` | `/demo` | Use one: a callback for a dialog, or a link |
| `logos` | 17 society logos | Up to 17. Phones show the first ten when open |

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
- `data.ts`, `motionPresets.ts`: content and timing

## Behaviour

- Three.js loads separately, so the headline and search appear without waiting for it.
- Rendering stops while the hero is off screen, and resolution drops on slow devices.
- With reduced motion turned on, the box is a still image and the scroll story is skipped.
- Without WebGL, the headline and search still work.
