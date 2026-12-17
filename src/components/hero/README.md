# HeroSection

Copy this folder into any React + Tailwind project. It brings its own images and needs one package: `npm i motion`.

```tsx
import { HeroSection } from './components/hero'

<HeroSection
  onSearch={(query) => runSearch(query)}
  onBookDemo={() => setDemoOpen(true)}
/>
```

| Prop | Default | Notes |
| --- | --- | --- |
| `headline` | `Find royalties you’re *owed*.` | Asterisks mark the red, underlined word |
| `description` | Current homepage copy | |
| `onSearch` | none | May return a promise. The record plays until it settles, and a rejection shows an error |
| `continueHref` | none | Link shown after a search |
| `onBookDemo` / `demoHref` | `/demo` | Use one: a callback for a dialog, or a link |
| `societies` | PRS, GEMA, ASCAP, JASRAC, SACEM, 200+ | Shown on the record. Six fit best |
| `societyCount` | `200` | |
| `logos` | 12 society logos | Scrolling strip |

## Theme

Colours come from the CSS variables and Tailwind colour names monetunes.com already uses
(`--accent-brand`, `--bg-canvas`, `text-fg-primary` and so on). In another project, copy the
`:root` and `@theme` blocks from `src/index.css`.

## Files

- `HeroSection.tsx`: layout and search state
- `RecordStage.tsx`: spin, drag, tilt, hover and the load sequence
- `grooveRenderer.ts`: canvas drawing, no React
- `RecordLabel.tsx`, `SocietyNode.tsx`, `Tonearm.tsx`: parts of the record
- `RoyaltySearch.tsx`, `HeroHeadline.tsx`, `Marquee.tsx`: everything else on screen
- `data.ts`, `motionPresets.ts`: content and timing

With reduced motion turned on, the record is drawn once and stays still. The frame loop does no
work while the hero is off screen.
