import { useParams } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { CallToAction } from '@components/kit/CallToAction'
import { toolBySlug } from '@constants/pages/ToolConstants'
import { AREA_SERVED, BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'
import NotFoundView from '../errors/NotFoundView'
import GooglePresenceCheck from './parts/GooglePresenceCheck'
import LogoCleaner from './parts/LogoCleaner'
import QRCodeGenerator from './parts/QRCodeGenerator'

// A registry tool with no flow here has no page, which keeps half-built tools out of the navigation and sitemap.
const FLOWS = {
  'google-presence-check': GooglePresenceCheck,
  'logo-background-remover': LogoCleaner,
  'qr-code-generator': QRCodeGenerator,
}

export default function ToolPageView() {
  const { slug } = useParams()
  const tool = toolBySlug(slug)
  const Flow = tool && FLOWS[tool.slug]
  if (!tool || !Flow) return <NotFoundView />

  return (
    <div>
      <SEO
        title={tool.title}
        description={tool.description}
        path={tool.path}
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Tools', path: '/tools' },
            { name: tool.name, path: tool.path },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            '@id': `${SITE_URL}${tool.path}#tool`,
            name: tool.name,
            url: `${SITE_URL}${tool.path}`,
            description: tool.description,
            applicationCategory: 'BusinessApplication',
            browserRequirements: 'Requires JavaScript.',
            operatingSystem: 'Any',
            provider: { '@id': BUSINESS_ID },
            areaServed: AREA_SERVED,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
        ]}
      />

      <Flow tool={tool} />

      <CallToAction title="Want this handled for you?" />
    </div>
  )
}
