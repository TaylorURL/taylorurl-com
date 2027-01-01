import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { MoreLink } from '@components/site/MoreLink'
import { Opening } from '@components/site/Opening'
import { RuledList } from '@components/site/RuledList'
import { TOOLS_INDEX } from '@constants/pages/ToolConstants'
import { toolBySlug } from '@utils/tools/ToolUtility'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import './tools.css'

const DESCRIPTION =
  'Free tools for running a business online: check what Google sees on your site, clear the background off a logo, and make a QR code. No account, no fee.'

const PRESENCE = toolBySlug('google-presence-check')
const LOGO = toolBySlug('logo-background-remover')
const QR = toolBySlug('qr-code-generator')

/** A tool's page, with the address already in its field. */
const handing = (path, name, address) =>
  address ? `${path}?${new URLSearchParams({ [name]: address })}` : path

export default function ToolsView() {
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const address = typed.trim()

  const send = event => {
    event.preventDefault()
    navigate(handing('/speed-check', 'site', address))
  }

  return (
    <div className="tu-tool">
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

      <Opening
        title="Run one, get your answer, leave."
        lead="No account, no fee, nothing to install."
      >
        <Fields as="form" action="/speed-check" onSubmit={send}>
          <div>
            <label htmlFor="tools-site">Type your web address, then pick one</label>
            <input
              id="tools-site"
              name="site"
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="yourbusiness.com"
              value={typed}
              onChange={event => setTyped(event.target.value)}
            />
          </div>
        </Fields>
        <div className="tu-tool-list">
          <RuledList
            items={[
              {
                title: 'Website Speed Check',
                logo: 'google',
                detail: 'How it loads on a phone, scored out of a hundred by Google.',
                to: handing('/speed-check', 'site', address),
              },
              {
                title: PRESENCE.name,
                logo: 'google',
                detail: PRESENCE.summary,
                to: handing(PRESENCE.path, 'site', address),
              },
              {
                title: QR.name,
                detail: 'The code for that address, to download and print.',
                to: handing(QR.path, 'url', address),
              },
              {
                title: LOGO.name,
                detail:
                  'Lift a logo off its background. A set of files comes back: clear, black and white.',
                to: LOGO.path,
              },
            ]}
          />
        </div>
      </Opening>

      <Band className="tu-tool-made">
        <h2 className="tu-h2">When the free one is not the one you need.</h2>
        <div>
          <p>I build the tool your business is missing.</p>
          <MoreLink to="/services/automation">What a Custom Tool Covers</MoreLink>
        </div>
      </Band>

      <Closing text="I need a tool that does one job for my business." />
    </div>
  )
}
