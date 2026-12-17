/** Turns the words between asterisks brand red. */
export const withRed = (text: string) =>
  text.split('*').map((part, index) =>
    index % 2 ? (
      <span key={index} className="text-accent-brand">
        {part}
      </span>
    ) : (
      part
    ),
  )
