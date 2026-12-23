/**
 * A padlock with a square for each character a password must have. It shuts when both passwords match.
 * @param {number} props.need - The fewest characters a password may have.
 * @param {number} props.typed - How many are in.
 * @param {boolean} props.shut
 */
export default function Lock({ need, typed, shut }) {
  return (
    <>
      <svg
        className={`tu-lock ${shut ? 'is-shut' : ''}`.trim()}
        viewBox="0 -6 34 46"
        aria-hidden="true"
      >
        <path className="tu-lock-bow" d="M7 2h2V0h16v2h2v18h-4V5h-1V4H12v1h-1v21H7z" />
        <path className="is-blue" d="M2 16h30v2h2v20h-2v2H2v-2H0V18h2z" />
        {Array.from({ length: need }, (_, index) => (
          <path
            key={index}
            className={index < typed ? 'is-mark' : 'is-deep'}
            d={`M${4 + (index % 3) * 9} ${20 + Math.floor(index / 3) * 9}h8v7h-8z`}
          />
        ))}
      </svg>
      <p className="tu-auth-say">{need} characters or more. The lock shuts when both match.</p>
    </>
  )
}
