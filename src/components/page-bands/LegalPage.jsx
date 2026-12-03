import { CheckList } from '@components/kit/CheckList'
import { FactList } from '@components/kit/FactList'
import { PageIntro } from '@components/kit/PageIntro'
import { Prose } from '@components/kit/Prose'
import { Section } from '@components/kit/Section'
import { CARD, TYPE } from '@constants/kit/KitStyleConstants'
import { SITE } from '../../../lib/constants/site/CurrentSiteConstants.js'

/**
 * Shell for the legal documents. Nothing waits on script, so the prerendered HTML reads in full.
 *
 * @param {object} props
 * @param {string} props.title - What the document is called.
 * @param {string} props.description - One line saying what it governs.
 * @param {string} props.effectiveDate - The day this version took effect.
 * @param {string} [props.appliesTo] - Who the document is addressed to.
 * @param {string[]} [props.summary] - The document in plain English, one line
 *   per point, set above the clauses. It summarises and never replaces them.
 * @param {string} [props.introText] - An opening paragraph before the clauses.
 * @param {Array<{title: string, content: string | React.ReactNode}>} props.sections -
 *   The clauses, in the order they are to be read.
 * @param {{heading: string, body: React.ReactNode}} [props.footer] - The card
 *   at the foot saying where to write about this document.
 * @param {React.ReactNode} [props.children] - Anything the page carries ahead
 *   of its clauses.
 */

// A clause's own address. Written from its heading so a section cannot be
// numbered into a link that changes the next time one is inserted above it.
function anchorFor(title) {
  return title
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Blank lines in a clause's text are paragraph breaks.
function paragraphsOf(content) {
  return content
    .split(/\n\s*\n/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean)
}

export default function LegalPage({
  title,
  description,
  effectiveDate,
  appliesTo,
  summary,
  introText,
  sections,
  footer,
  children,
}) {
  const clauses = sections.map((section, index) => ({
    ...section,
    id: anchorFor(section.title),
    number: index + 1,
  }))

  const facts = [
    { label: 'Effective', value: effectiveDate },
    {
      label: 'Issued by',
      value: `${SITE.brandName}${SITE.location ? `, ${SITE.location}` : ''}`,
    },
    appliesTo && { label: 'Applies to', value: appliesTo },
  ].filter(Boolean)

  return (
    <article>
      <PageIntro
        title={title}
        lead={description}
        actions={false}
        media={<FactList items={facts} className="lg:ml-auto lg:max-w-[420px]" />}
      />

      <Section className="!pt-2" inner="[&>*]:mx-auto [&>*]:max-w-[720px]">
        {/* Labelled as a summary, so no reader takes it for the binding text. */}
        {summary && (
          <section aria-labelledby="in-short" className={`${CARD} p-6 sm:p-8`}>
            <h2 id="in-short" className={TYPE.h3}>
              In short
            </h2>
            <CheckList items={summary} className="mt-5" />
            <p className={`${TYPE.small} mt-6`}>
              This summary is written for speed and is not the agreement. The numbered sections
              below are, and they govern wherever the two could be read differently.
            </p>
          </section>
        )}

        {introText && (
          <Prose className="mt-10">
            <p>{introText}</p>
          </Prose>
        )}

        {children}

        <nav aria-label="Contents" className="mt-12">
          <h2 className={TYPE.h3}>Contents</h2>
          <ol className="mt-4 grid gap-x-10 gap-y-2.5 sm:grid-cols-2">
            {clauses.map(clause => (
              <li key={clause.id} className="flex gap-3 text-[15px] leading-snug">
                <span className="w-5 shrink-0 tabular-nums text-ink-mute">{clause.number}</span>
                <a
                  href={`#${clause.id}`}
                  className="text-[color:var(--link)] transition-colors duration-150 hover:text-ink"
                >
                  {clause.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <Prose className="mt-4">
          {clauses.map(clause => (
            <section key={clause.id} id={clause.id} className="scroll-mt-28">
              <h2>
                <span className="mr-3 tabular-nums text-ink-mute">{clause.number}</span>
                {clause.title}
              </h2>
              {typeof clause.content === 'string'
                ? paragraphsOf(clause.content).map(paragraph => <p key={paragraph}>{paragraph}</p>)
                : clause.content}
            </section>
          ))}
        </Prose>

        {footer && (
          <div className={`${CARD} mt-16 p-6 sm:p-8`}>
            <h2 className={TYPE.h3}>{footer.heading}</h2>
            <p className={`${TYPE.body} mt-2`}>{footer.body}</p>
          </div>
        )}
      </Section>
    </article>
  )
}
