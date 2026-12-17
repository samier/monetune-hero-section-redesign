import type { Artist } from './calculator'

type ArtistPortraitProps = {
  artist: Artist
  /** False when the liquid stage draws the red rim around the photo. */
  rim?: boolean
}

/** The artist's photo inside a drop, with the same light on it as the big one. */
export function ArtistPortrait({ artist, rim = true }: ArtistPortraitProps) {
  return (
    <span
      className={`grid size-full place-items-center rounded-full p-[9%] ${rim ? 'bg-accent-brand shadow-[0_0_40px_hsl(var(--accent-brand)/0.4)]' : ''}`}
    >
      <span className="relative block size-full overflow-hidden rounded-full bg-[hsl(var(--surface-3))] shadow-[0_0_0_1px_rgb(0_0_0/0.35)]">
        {artist.image ? (
          <img src={artist.image} alt="" draggable={false} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-2xl font-semibold text-fg-secondary">
            {artist.name.charAt(0).toUpperCase()}
          </span>
        )}
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_38%,transparent_52%,rgb(0_0_0/0.5)_100%)] shadow-[inset_0_2px_5px_rgb(255_255_255/0.35),inset_0_-6px_14px_hsl(var(--accent-brand)/0.55)]"
        />
        {rim && <span aria-hidden className="absolute left-[23%] top-[15%] h-[9%] w-[17%] -rotate-[24deg] -skew-x-[24deg] rounded-[2px] bg-white/85" />}
      </span>
    </span>
  )
}
