/** One look for the search field and the email field. */
export const fieldClass =
  'flex flex-col gap-2 rounded-md border border-[hsl(var(--fg-primary)/0.18)] bg-[hsl(var(--surface-1)/0.92)] p-2 transition-[border-color,box-shadow] duration-200 focus-within:border-accent-brand focus-within:shadow-[0_0_0_4px_hsl(var(--accent-brand)/0.22)] sm:flex-row'

export const inputClass =
  'h-12 w-full bg-transparent text-base text-fg-primary placeholder:text-fg-secondary focus:outline-none md:h-13 xl:text-lg'

export const buttonClass =
  'group/cta relative inline-flex h-12 items-center justify-center overflow-hidden whitespace-nowrap rounded-sm bg-accent-brand px-5 font-semibold text-[hsl(var(--accent-brand-fg))] transition-colors duration-150 hover:bg-[hsl(var(--accent-brand-press))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--fg-primary))] md:h-13 xl:px-6 short:px-4 short:text-sm'

export const linkClass =
  'rounded-sm font-semibold text-fg-primary underline decoration-[hsl(var(--fg-primary)/0.3)] decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-accent-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[hsl(var(--fg-primary))]'
