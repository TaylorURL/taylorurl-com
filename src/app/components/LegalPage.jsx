import { m } from 'framer-motion'
import PageHero from './PageHero'
import { pageTransition, staggerChild } from '@constants/animations'

/**
 * @param {object} props
 * @param {string} props.title - page heading
 * @param {string} props.description - subtitle text
 * @param {string} [props.eyebrow] - standing label above the hero headline
 * @param {string} [props.effectiveDate] - "Last Updated" or "Effective Date" text
 * @param {string} [props.introText] - introductory paragraph before sections
 * @param {Array<{title: string, content: string | React.ReactNode}>} props.sections - content sections
 * @param {{heading: string, body: React.ReactNode}} [props.footer] - optional footer card
 * @param {React.ReactNode} [props.children] - additional content after sections
 */
export default function LegalPage({
  title,
  description,
  eyebrow = 'Legal',
  effectiveDate,
  introText,
  sections,
  footer,
  children,
}) {
  return (
    <m.div {...pageTransition}>
      <PageHero title={title} description={description} eyebrow={eyebrow} />

      <section className="bg-paper py-20 sm:py-28">
        <div className="container-rail-tight">
          <div className="mx-auto max-w-[760px]">
            {effectiveDate && (
              <p className="text-paper-faint section-label mb-10">{effectiveDate}</p>
            )}

            {introText && (
              <p className="mb-10 text-[17px] leading-relaxed text-paper-soft">{introText}</p>
            )}

            {children}

            <div className="space-y-12">
              {sections.map((section, index) => (
                <m.div key={section.title} {...staggerChild(index, 0.04)}>
                  <div className="mb-4 flex items-baseline gap-4">
                    <span className="section-label text-accent">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h2 className="text-[22px] font-semibold tracking-tight text-ink-paper sm:text-[26px]">
                      {section.title}
                    </h2>
                  </div>
                  {typeof section.content === 'string' ? (
                    <p className="text-[16px] leading-relaxed text-paper-soft">{section.content}</p>
                  ) : (
                    section.content
                  )}
                </m.div>
              ))}
            </div>

            {footer && (
              <div className="panel-static mt-16 bg-paper p-6 sm:p-8">
                <p className="section-label mb-3 text-accent">{footer.heading}</p>
                <p className="text-[15px] leading-relaxed text-paper-soft">{footer.body}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </m.div>
  )
}
