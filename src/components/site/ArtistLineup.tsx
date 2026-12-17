import { Marquee } from '../hero'

/** The section that follows the hero on monetunes.com, for context. */
const ROWS = [
  {
    duration: 80,
    names: ['Zedd', '2Pac', 'Maren Morris', 'Babyface', 'Gladys Knight', 'PARTYNEXTDOOR', 'Christina Milian', 'Vanessa Hudgens', '24kGoldn', 'Fabolous', 'JORDAN ADETUNJI', 'Flowdan', 'Kool Keith', 'cupcakKe'],
  },
  {
    duration: 100,
    reverse: true,
    names: ['Daddy Yankee', 'Nicky Jam', 'Anuel AA', 'El Alfa', 'Duki', 'Tokischa', 'Ryan Castro', 'Zion & Lennox', 'Jowell & Randy', 'Bryant Myers', 'Omar Courtz', 'Ñengo Flow', 'Ñejo', 'J Alvarez', 'Nanpa Básico', 'MC Bin Laden', 'MC GW', 'MC Saci'],
  },
  {
    duration: 100,
    names: ['Paul van Dyk', 'Laidback Luke', 'Blasterjaxx', 'Bassjackers', 'BEAUZ', 'Mind Against', 'Merk & Kremont', 'Firebeatz', 'Tungevaag', 'VTSS', 'Bryan Kearney', 'John O’Callaghan', 'BNXN', 'Seyi Vibez', 'Korede Bello', 'Mark Tuan', 'XIUMIN'],
  },
]

export function ArtistLineup() {
  return (
    <section className="overflow-hidden py-20 md:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 md:flex-row md:items-end md:justify-between">
        <h2 className="max-w-[17ch] text-balance text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">
          100K+ songs from the <span className="text-accent-brand">biggest</span> names in music.
        </h2>
        <div className="md:text-right">
          <a
            href="https://www.monetunes.com/free-royalty-calculator"
            className="flex h-13 items-center justify-center rounded-sm bg-accent-brand px-7 font-semibold transition-colors duration-150 hover:bg-[hsl(var(--accent-brand-press))] md:inline-flex"
          >
            Find my missing royalties
          </a>
          <p className="mt-3 text-center text-sm text-fg-secondary md:text-right">
            Free estimate from your Spotify link
          </p>
        </div>
      </div>
      <div className="mt-14 space-y-2">
        {ROWS.map((row) => (
          <Marquee key={row.names[0]} duration={row.duration} reverse={row.reverse}>
            {row.names.map((name) => (
              <span key={name} className="flex items-center whitespace-nowrap text-2xl font-bold tracking-tight md:text-4xl">
                {name}
                <span aria-hidden className="mx-6 size-1.5 rounded-full bg-[hsl(var(--fg-primary)/0.3)] md:mx-8" />
              </span>
            ))}
          </Marquee>
        ))}
      </div>
    </section>
  )
}
