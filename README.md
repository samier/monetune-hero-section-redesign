# Monetunes hero

A rebuild of the monetunes.com homepage hero in React, TypeScript, Tailwind CSS, Motion (Framer Motion) and Three.js.

## Live versions

| Version | Branch | Live link |
| --- | --- | --- |
| Approach 1 | `feature/approach-1` | https://monetune-hero-section-approach-1.vercel.app/ |
| Approach 2 | `feature/approach-2` | https://monetune-hero-section-approach-2.vercel.app/ |
| Approach 3 (this branch) | `feature/approach-3` | https://monetune-hero-section-approach-3.vercel.app/ |

## Install and run

You need [Node.js](https://nodejs.org) 22.12 or newer.

1. Clone this branch and open the folder:

   ```bash
   git clone -b feature/approach-3 https://github.com/samier/monetune-hero-section-redesign.git
   cd monetune-hero-section-redesign
   ```

2. Install the packages:

   ```bash
   npm install
   ```

3. Start the site, then open http://localhost:5173:

   ```bash
   npm run dev
   ```

To make a production build in `dist` and preview it:

```bash
npm run build
npm run preview
```

## About the code

The hero is a self-contained component in [`src/components/hero`](src/components/hero/README.md).
The header and the section below it (`src/components/site`) are there for context.
Logos and copy belong to Monetunes and the societies shown.
