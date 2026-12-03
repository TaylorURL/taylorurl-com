import { Helmet } from 'react-helmet-async'
import { BRAND_NAME } from '@constants/navigation/NavigationConstants'
import { ORGANIZATION, SITE_URL } from '@constants/seo/SEOConstants'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

// The share card, not the logo: a bare mark strands the reader with no context,
// and the platforms that build the card want a 1200x630 raster.
const DEFAULT_IMAGE = `${SITE_URL}${SITE.head.image}`
const DEFAULT_IMAGE_ALT = SITE.head.imageAlt
const DEFAULT_HOME_TITLE = SITE.head.homeTitle
const DEFAULT_DESCRIPTION = SITE.head.description
const TITLE_SUFFIX = ` | ${BRAND_NAME}`

// On every page, so a reference and its node reach a crawler in one document.
// Empty where index.html already carries it.
const SITE_NODES = ORGANIZATION ? [ORGANIZATION] : []

// Results cut off at 60 characters; the brand suffix is dropped first.
function composeTitle(title) {
  if (!title) return DEFAULT_HOME_TITLE
  const composed = `${title}${TITLE_SUFFIX}`
  return composed.length <= 60 ? composed : title
}

function toSchemaArray(schema) {
  if (!schema) return []
  return Array.isArray(schema) ? schema.filter(Boolean) : [schema]
}

/**
 * Page head. `path` must be root-relative and match the route, or the canonical points elsewhere.
 * `image` URLs must be absolute, since crawlers fetch them without the page.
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
  const url = `${SITE_URL}${path}`
  const schemaNodes = [...SITE_NODES, ...toSchemaArray(schema)]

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
