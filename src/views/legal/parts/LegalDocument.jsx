import { Band } from '@components/site/Band'
import { Opening } from '@components/site/Opening'
import { Reading } from '@components/site/Reading'
import { SITE } from '../../../../lib/constants/site/CurrentSiteConstants.js'
import LegalContents from './LegalContents'
import './legal.css'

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

/**
 * A legal document. Nothing waits on script, so the prerendered HTML reads in full.
 * @param {object} props
 * @param {string} props.title - What the document is called.
 * @param {string} props.description - One line saying what it governs.
 * @param {string} props.effectiveDate - The day this version took effect.
 * @param {string} [props.appliesTo] - Who the document is addressed to.
 * @param {string[]} [props.summary] - A plain-English summary above the clauses, one per line.
 * @param {string} [props.introText] - An opening paragraph before the clauses.
 * @param {Array<{title: string, content: React.ReactNode}>} props.sections - The clauses, in order.
 * @param {{heading: string, body: React.ReactNode}} [props.footer] - Where to write about it.
 * @param {React.ReactNode} [props.children] - Anything shown before the clauses.
 */
export default function LegalDocument({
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
      <Opening ground="white" title={title} lead={description} className="tu-legal-top">
        <dl>
          {facts.map(fact => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </Opening>

      {/* Labelled as a summary, so no reader takes it for the binding text. */}
      {summary && (
        <Band ground="pale" className="tu-legal-short" aria-labelledby="in-short">
          <h2 id="in-short">In short</h2>
          <ul>
            {summary.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p>
            This summary is written for speed and is not the agreement. The numbered sections below
            are, and they govern wherever the two could be read differently.
          </p>
        </Band>
      )}

      <Band className="tu-legal" label={title}>
        {(introText || children) && (
          <Reading className="tu-legal-intro">
            {introText && <p>{introText}</p>}
            {children}
          </Reading>
        )}
        <LegalContents clauses={clauses} />
        <Reading>
          {clauses.map(clause => (
            <section key={clause.id} id={clause.id}>
              <h2>
                <span>{clause.number}</span>
                {clause.title}
              </h2>
              {typeof clause.content === 'string'
                ? paragraphsOf(clause.content).map(paragraph => <p key={paragraph}>{paragraph}</p>)
                : clause.content}
            </section>
          ))}
          {footer && (
            <div className="tu-legal-ask">
              <h2>{footer.heading}</h2>
              <p>{footer.body}</p>
            </div>
          )}
        </Reading>
      </Band>
    </article>
  )
}
