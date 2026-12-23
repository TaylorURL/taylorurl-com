// A triangle of whole steps: nine rows, each one square narrower at both ends than the last.
const flap = down =>
  Array.from({ length: 9 }, (_, row) => {
    const y = down ? 18 + 2 * row : 16 - 2 * row
    return `M${2 + 3 * row} ${y}h${56 - 6 * row}v2h-${56 - 6 * row}z`
  }).join('')

/**
 * The email with the link in it, addressed as it is typed.
 * @param {'ready' | 'sent' | 'spent'} props.state - `spent` is open and empty: a link that has been used or has expired.
 */
export default function Envelope({ address, state = 'ready', children }) {
  const spent = state === 'spent'
  return (
    <>
      <div className={`tu-mail is-${state}`} aria-hidden="true">
        <svg viewBox={spent ? '0 0 60 58' : '0 18 60 40'}>
          <path className="is-white" d="M1 18h58v1h1v38h-1v1H1v-1H0V19h1z" />
          {spent ? (
            <>
              <path className="is-line" d={flap(false)} />
              <path className="is-deep" d={flap(true)} />
            </>
          ) : (
            <>
              <path className="is-line" d={flap(true)} />
              <path className="is-seal" d="M25 30h10v1h1v10h-1v1H25v-1h-1V31h1z" />
              <path
                className="is-hole"
                d={
                  state === 'sent'
                    ? 'M26 36h2v2h-2zM28 38h2v2h-2zM30 36h2v2h-2zM32 34h2v2h-2z'
                    : 'M28 32h4v1h1v3h-1v1h-1v3h-2v-3h-1v-1h-1v-3h1z'
                }
              />
            </>
          )}
        </svg>
        {address && <p>{address}</p>}
      </div>
      {children && <p className="tu-auth-say">{children}</p>}
    </>
  )
}
