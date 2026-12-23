import { Message } from '@components/site/Message'
import { SITE } from '@lib/constants/site/CurrentSiteConstants.js'

// What a search result shows before it cuts off.
const TITLE_MAX = 60
const DESCRIPTION_MAX = 160

/** This site's own search listing, drawn before the visitor's is known. */
const OWN_LISTING = {
  host: new URL(SITE.origin).host,
  title: SITE.head.homeTitle,
  description: SITE.head.description,
  shares: true,
}

/** Text up to its limit, with what a result would cut off marked. */
function Cut({ text, limit }) {
  if (text.length <= limit) return text
  return (
    <>
      {text.slice(0, limit)}
      <mark>{text.slice(limit)}</mark>
    </>
  )
}

/**
 * A site as a search shows it and as a text shows it. What is missing or cut off is marked.
 * @param {object} props
 * @param {{ host: string, title: string | null, description: string | null, shares: boolean }} [props.listing]
 *   The visitor's. Without one, this site's own is drawn.
 */
export function SearchPicture({ listing }) {
  const example = !listing
  const { host, title, description, shares } = listing ?? OWN_LISTING
  const name = host.replace(/^www\./, '')
  return (
    <div className="tu-listing">
      <figure>
        <figcaption>{example ? 'My own site, in a search' : 'Your site, in a search'}</figcaption>
        <div className="tu-listing-result">
          <p className="tu-listing-host">
            <i aria-hidden="true">{name[0]}</i>
            {name}
          </p>
          <p className="tu-listing-title">
            {title ? (
              <Cut text={title} limit={TITLE_MAX} />
            ) : (
              <mark>No title. Google makes one up.</mark>
            )}
          </p>
          <p>
            {description ? (
              <Cut text={description} limit={DESCRIPTION_MAX} />
            ) : (
              <mark>No description. Google takes the first sentence it finds.</mark>
            )}
          </p>
        </div>
      </figure>
      <figure>
        <figcaption>{example ? 'And sent in a text' : 'And your link in a text'}</figcaption>
        <Message as="div" className="tu-listing-text">
          {example && (
            <img
              src="/images/tools/share-card.webp"
              alt="The picture that shows when taylorurl.com is shared"
              width="800"
              height="420"
              loading="lazy"
              decoding="async"
            />
          )}
          {!example && (
            <span className={`tu-listing-card ${shares ? '' : 'is-blank'}`.trim()}>
              {shares ? 'Your share picture shows here' : 'No picture is set'}
            </span>
          )}
          <span>{name}</span>
        </Message>
      </figure>
    </div>
  )
}
