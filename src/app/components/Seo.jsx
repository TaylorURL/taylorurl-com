import { Helmet } from 'react-helmet-async'
import { BRAND_NAME } from '@constants/navigation'

const BASE_URL = 'https://www.taylorurl.com'
// The share card, not the logo: a bare mark strands the reader with no context,
// and the platforms that build the card want a 1200x630 raster.
const DEFAULT_IMAGE = `${BASE_URL}/og.png`
const DEFAULT_IMAGE_ALT =
  'Real websites for local businesses. Design, build, hosting, and getting found on Google, for shops and trades around Baytown and Houston.'
const DEFAULT_HOME_TITLE = 'Web Design & Development in Baytown, TX | TaylorURL LLC'
const DEFAULT_DESCRIPTION =
  'Web design and development in Baytown, TX for shops, restaurants, trades, and local pros around Houston. Custom sites built to get found on Google.'
const TITLE_SUFFIX = ` | ${BRAND_NAME}`

// 60 chars is where search results start truncating, so the page-specific part
// gets trimmed before the brand suffix does.
function composeTitle(title) {
  if (!title) return DEFAULT_HOME_TITLE
  const composed = `${title}${TITLE_SUFFIX}`
  if (composed.length <= 60) return composed
  const allowance = 60 - TITLE_SUFFIX.length
  return `${title.slice(0, Math.max(0, allowance - 1)).trimEnd()}…${TITLE_SUFFIX}`
}

function toSchemaArray(schema) {
  if (!schema) return []
  return Array.isArray(schema) ? schema.filter(Boolean) : [schema]
}

/**
 * Every page's head: title, description, canonical, share cards and JSON-LD.
 *
 * `path` is joined onto the canonical origin rather than read from the router,
 * so it has to be root-relative and has to match the route the page is mounted
 * at. A page that passes the wrong one publishes a canonical pointing
 * somewhere else, which is the one mistake here search acts on.
 *
 * `image` and `imageAlt` take absolute URLs because a share card is fetched by
 * a crawler with no page to resolve a relative path against. `schema` takes one
 * node or several; each is emitted as its own script tag.
 */
export default function Seo({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '',
  image = DEFAULT_IMAGE,
  imageAlt = DEFAULT_IMAGE_ALT,
  ogType = 'website',
  schema,
  noIndex = false,
  article,
}) {
  const fullTitle = composeTitle(title)
  const url = `${BASE_URL}${path}`
  const schemaNodes = toSchemaArray(schema)

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noIndex ? (
        <meta name="robots" content="noindex,nofollow" />
      ) : (
        <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1" />
      )}
      <link rel="canonical" href={url} />

      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={ogType} />
      <meta property="og:site_name" content={BRAND_NAME} />
      <meta property="og:locale" content="en_US" />
      <meta property="og:image" content={image} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={imageAlt} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={imageAlt} />

      {article?.publishedTime && (
        <meta property="article:published_time" content={article.publishedTime} />
      )}
      {article?.modifiedTime && (
        <meta property="article:modified_time" content={article.modifiedTime} />
      )}
      {article?.section && <meta property="article:section" content={article.section} />}
      {article?.tags?.map(tag => (
        <meta key={tag} property="article:tag" content={tag} />
      ))}

      {schemaNodes.map((node, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(node)}
        </script>
      ))}
    </Helmet>
  )
}
