import SEO from '@components/seo/SEO'
import { CallToAction } from '@components/kit/CallToAction'
import { Grid } from '@components/kit/Grid'
import { LinkCard } from '@components/kit/LinkCard'
import { PageIntro } from '@components/kit/PageIntro'
import { Section } from '@components/kit/Section'
import { SectionHead } from '@components/kit/SectionHead'
import { TOOLS_INDEX } from '@constants/pages/ToolConstants'
import { NAV_GROUPS } from '@constants/navigation/NavigationConstants'
import { BUSINESS_ID, SITE_URL, breadcrumbSchema } from '@constants/seo/SEOConstants'

const DESCRIPTION =
  'Free tools for running a business online: check what Google sees on your site, clear the background off a logo, and make a QR code. No account, no fee.'

// Read from the menu row: the speed check lives outside /tools/, so it is not in the tools registry.
const SPEED_CHECK = NAV_GROUPS.find(group => group.key === 'tools')?.columns[0].items.find(
  item => item.to === '/speed-check'
)

// Speed check first: it is the tool most visitors come for.
const CARDS = [
  SPEED_CHECK && { to: SPEED_CHECK.to, title: SPEED_CHECK.label, body: SPEED_CHECK.summary },
  ...TOOLS_INDEX.map(tool => ({ to: tool.path, title: tool.name, body: tool.summary })),
].filter(Boolean)

export default function ToolsView() {
  return (
    <div>
      <SEO
        title="Free Tools for Local Businesses"
        description={DESCRIPTION}
        path="/tools"
        schema={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Tools', path: '/tools' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Free tools',
            url: `${SITE_URL}/tools`,
            description: DESCRIPTION,
            about: { '@id': BUSINESS_ID },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: TOOLS_INDEX.map((tool, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: tool.name,
                url: `${SITE_URL}${tool.path}`,
              })),
            },
          },
        ]}
      />

      <PageIntro
        title="Run one, get your answer, leave."
        lead="No account, no fee, nothing to install."
        actions={false}
      />

      <Section label="The tools" className="!pt-0">
        <Grid cols={4}>
          {CARDS.map(card => (
            <LinkCard key={card.to} to={card.to} title={card.title} body={card.body} />
          ))}
        </Grid>
      </Section>

      <Section tight label="Built to order" className="!pt-0">
        <SectionHead
          title="When the free one is not the one you need."
          link={{ to: '/services/automation', label: 'What a Custom Tool Covers' }}
          className="!mb-0"
        />
      </Section>

      <CallToAction title="Tell me about your business." />
    </div>
  )
}
