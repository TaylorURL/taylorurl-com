import SEO from '@components/seo/SEO'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { ABOUT } from '@constants/pages/AboutConstants'
import { BIO_TITLE } from '@lib/utils/mail/BioUtility.js'
import SecondSiteAbout from './parts/SecondSiteAbout'
import StudioAbout from './parts/StudioAbout'
import { IS_SECOND_SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

export default function AboutView() {
  return (
    <>
      <SEO
        title={ABOUT.seo.title}
        description={ABOUT.seo.description}
        path="/about"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'About', path: '/about' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            url: `${SITE_URL}/about`,
            mainEntity: { '@id': BUSINESS_ID },
            about: {
              '@type': 'Person',
              '@id': `${SITE_URL}/#trenton`,
              name: 'Trenton Taylor',
              jobTitle: BIO_TITLE,
              worksFor: { '@id': BUSINESS_ID },
              url: `${SITE_URL}/about`,
            },
          },
        ]}
      />

      {IS_SECOND_SITE ? <SecondSiteAbout /> : <StudioAbout />}
    </>
  )
}
