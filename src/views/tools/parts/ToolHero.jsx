import { Container } from '@components/kit/Container'
import { TYPE } from '@constants/kit/KitStyleConstants'

/**
 * The first screen of a tool: headline, one sentence, and the tool right under them.
 *
 * @param {object} props
 * @param {string} props.title - The headline, a short sentence.
 * @param {string} [props.lead] - The sentence under it.
 * @param {boolean} [props.narrow] - For a tool that asks for an address or two.
 * @param {import('react').ReactNode} props.children - The tool's card, and
 *   whatever stands under it before the page moves on.
 */
export function ToolHero({ title, lead, narrow = false, children }) {
  return (
    <section className="wa-hero-band pb-14 pt-12 sm:pb-20 sm:pt-20">
      <Container>
        <div className="max-w-[640px]">
          <h1 className={TYPE.display}>{title}</h1>
          {lead && <p className={`${TYPE.lead} mt-5 max-w-[34rem]`}>{lead}</p>}
        </div>
        {/* Spans the whole column even when narrow, so a wide screen has no empty right side. */}
        <div className={`mt-10 space-y-10 sm:mt-12 ${narrow ? 'w-full' : ''}`}>{children}</div>
      </Container>
    </section>
  )
}
