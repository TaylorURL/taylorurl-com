import { SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'

/** The studio's phone (when given) and support email as links. */
export function ContactLine({ phone }) {
  return (
    <p>
      {phone ? (
        <>
          <a className="console-link" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
            {phone}
          </a>
          {' or '}
        </>
      ) : null}
      <a className="console-link" href={`mailto:${SUPPORT_EMAIL}`}>
        {SUPPORT_EMAIL}
      </a>
    </p>
  )
}
