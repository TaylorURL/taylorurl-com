import { CallToAction } from '@components/kit/CallToAction'
import { CheckList } from '@components/kit/CheckList'
import { PageIntro } from '@components/kit/PageIntro'
import { Section } from '@components/kit/Section'
import { SectionHead } from '@components/kit/SectionHead'
import { StatPanel } from '@components/kit/StatPanel'
import { Steps } from '@components/kit/Steps'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'
import SEO from '@components/seo/SEO'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'
import { ABOUT } from '@constants/pages/AboutConstants'
import { BIO_NAME, BIO_TEXT, BIO_TITLE } from '@lib/utils/mail/BioUtility.js'
import { retryable } from '@utils/loading/RetryImageUtility'

/** Must match the widths saved in `public/images`. */
const PHOTO_WIDTHS = [360, 720, 1440]

const sentence = (...parts) => `${parts.join(' ').trim().replace(/\.$/, '')}.`

const VALUES = ABOUT.values.map(item => ({ title: item.title, body: item.description }))
const HALF = Math.ceil(VALUES.length / 2)

// The caption names both people, so the crop must keep both faces (3:2 about the middle).
// Uses the retry ladder because a failed `<img>` never tries again.
function Photo() {
  const { alt, caption } = ABOUT.photo ?? {}
  return (
    <figure>
      <img
        src={`/images/trenton-taylor-photo-${PHOTO_WIDTHS[1]}.webp`}
        srcSet={PHOTO_WIDTHS.map(
          width => `/images/trenton-taylor-photo-${width}.webp ${width}w`
        ).join(', ')}
        sizes="(min-width: 1024px) 600px, 100vw"
        alt={alt ?? BIO_NAME}
        width="1440"
        height="786"
        loading="eager"
        decoding="async"
        fetchPriority="high"
        className="block aspect-[3/2] h-auto w-full rounded-[16px] bg-[var(--card)] object-cover object-center"
        {...retryable()}
      />
      {caption && <figcaption className={`${TYPE.small} mt-3`}>{caption}</figcaption>}
    </figure>
  )
}

// Shared by both sites; each site's copy comes from `@constants/pages/AboutConstants`.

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

      <PageIntro title={ABOUT.hero.title} lead={ABOUT.hero.description} media={<Photo />} />

      <Section label="My story" className="!pt-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
          <div className="min-w-0">
            <h2 className={TYPE.h2}>{ABOUT.story.heading}</h2>
            <div className={`${TYPE.body} mt-5 space-y-4 text-[17px]`}>
              {ABOUT.story.paragraphs.map(paragraph => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>

          <aside className={`${CARD} self-start p-6 sm:p-8`}>
            <h3 className={TYPE.h3}>{BIO_NAME}</h3>
            <p className={`${TYPE.small} mt-0.5`}>{BIO_TITLE}</p>
            <p className={`${TYPE.body} mt-4`}>{BIO_TEXT}</p>
            <h3 className={`${TYPE.h3} mt-8`}>{ABOUT.place.label}</h3>
            <p className={`${TYPE.body} mt-2`}>{ABOUT.place.body}</p>
          </aside>
        </div>
      </Section>

      <Section label="How a project runs">
        <SectionHead
          title={sentence(ABOUT.processIntro.headingLine, ABOUT.processIntro.accentText)}
        />
        <Steps items={ABOUT.process.map(step => ({ title: step.title, body: step.description }))} />
      </Section>

      <Section label={sentence(ABOUT.work.headingLine, ABOUT.work.accentText)}>
        <SectionHead title={sentence(ABOUT.work.headingLine, ABOUT.work.accentText)} />
        <StatPanel items={ABOUT.stats} />
        <div className="mt-10 grid gap-x-12 gap-y-3.5 md:grid-cols-2">
          <CheckList items={VALUES.slice(0, HALF)} />
          <CheckList items={VALUES.slice(HALF)} />
        </div>
      </Section>

      <CallToAction title={sentence(ABOUT.closing.heading, ABOUT.closing.accentText)} />
    </>
  )
}
