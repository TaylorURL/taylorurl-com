import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SEO from '@components/seo/SEO'
import { ActionLink } from '@components/site/ActionLink'
import { Answer } from '@components/site/Answer'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { RuledList } from '@components/site/RuledList'
import { TOOLS_INDEX } from '@constants/pages/ToolConstants'
import { toolBySlug } from '@utils/tools/ToolUtility'
import { BUSINESS_ID, SITE_URL } from '@constants/seo/SEOConstants'
import { breadcrumbSchema } from '@utils/seo/SchemaUtility'
import { SITE } from '@lib/constants/site/CurrentSiteConstants.js'
import { linkFrom } from '@utils/tools/LinkUtility'
import { encodeQr } from '@utils/tools/QREncodeUtility'
import { FilePick } from './parts/FilePick'
import { QRCode } from './parts/QRCode'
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

  // A QR code holds only so much, and past that there is none to draw.
  const grid = useMemo(() => {
    try {
      return encodeQr(linkFrom(address) || SITE.origin)
    } catch {
      return null
    }
  }, [address])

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

      <Band ground="navy" className="tu-opening is-long tu-bench">
        <h1>Run one, get your answer, leave.</h1>
        <p className="tu-opening-lead">No account, no fee, nothing to install.</p>

        <div className="tu-bench-address">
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
            ]}
          />
        </div>

        <figure>
          {grid && <QRCode grid={grid} />}
          <figcaption>
            {grid ? (
              <>
                {address ? 'Scan it. It opens' : 'Scan it. It opens my site,'}{' '}
                <b>{address || new URL(SITE.origin).host.replace('www.', '')}</b>
              </>
            ) : (
              <span className="tu-too-long">That address is too long for a QR code.</span>
            )}
          </figcaption>
        </figure>
      </Band>

      <Band ground="pale" className="tu-bench-logo">
        <div className="tu-bench-lift">
          <figure className="tu-on-blue">
            <figcaption>Example file</figcaption>
            <img
              src="/images/tools/example-logo.webp"
              alt="An example logo on a white box"
              width="460"
              height="410"
              loading="lazy"
              decoding="async"
            />
          </figure>
          <figure className="is-lifted">
            <figcaption>Lifted off</figcaption>
            <img
              src="/images/tools/example-logo-lifted.webp"
              alt="The example logo with its white box gone"
              width="400"
              height="350"
              loading="lazy"
              decoding="async"
            />
          </figure>
        </div>
        <div>
          <Answer as="h2">Lift a logo off its background.</Answer>
          <p>A set of files comes back: clear, black and white.</p>
          <FilePick
            onPick={file => navigate(LOGO.path, { state: { file } })}
            label="Drop a logo here or choose a file"
          />
          <ActionLink to={LOGO.path} kind="text">
            {LOGO.name}
          </ActionLink>
        </div>
      </Band>

      <Band ground="white" className="tu-bench-made">
        <Answer as="h2" size="large">
          When the free one is not the one you need.
        </Answer>
        <div>
          <p>I build the tool your business is missing.</p>
          <ActionLink to="/services/automation" kind="line">
            What a Custom Tool Covers
          </ActionLink>
        </div>
      </Band>

      <Closing text="I need a tool that does one job for my business." />
    </div>
  )
}
