import { useMemo, useState } from 'react'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { RuledList } from '@components/site/RuledList'
import { COMPANY_PHONE, SUPPORT_EMAIL } from '@constants/navigation/NavigationConstants'
import { SITE } from '@lib/constants/site/CurrentSiteConstants.js'
import { useToast } from '@hooks/chrome/useToast'
import { faultMessage } from '@utils/errors/FaultUtility'
import { linkFrom } from '@utils/tools/LinkUtility'
import { LEVELS, encodeQr, maximumBytes } from '@utils/tools/QREncodeUtility'
import { qrPngBlob, qrSvgBlob } from '@utils/tools/QRRenderUtility'
import { useHandedOver } from '../../../hooks/tools/useHandedOver'
import { QRCode } from './QRCode'
import TilePicker from './TilePicker'

const NOT_DRAWN = 'That could not be turned into a code. Change what it points at and try again.'

const NOT_SAVED = 'That file could not be saved. Try the download again.'

// Each kind writes the string a scanner reads: its prefix decides whether the phone opens, dials or joins.
const KINDS = [
  {
    id: 'link',
    label: 'A Web Address',
    fields: [{ name: 'url', label: 'Web address', placeholder: 'yourbusiness.com', type: 'text' }],
    does: 'opens',
    long: 'That address is',
    compose: values => linkFrom(values.url),
  },
  {
    id: 'phone',
    label: 'A Phone Number',
    fields: [{ name: 'phone', label: 'Phone number', placeholder: '281 555 0140', type: 'tel' }],
    does: 'calls',
    long: 'That number is',
    compose: values => {
      const digits = values.phone.replace(/[^\d+]/g, '')
      return digits ? `tel:${digits}` : ''
    },
  },
  {
    id: 'email',
    label: 'An Email Address',
    fields: [
      { name: 'email', label: 'Email address', placeholder: 'you@yourbusiness.com', type: 'email' },
      { name: 'subject', label: 'Subject', placeholder: 'Quote request', type: 'text' },
    ],
    does: 'writes to',
    long: 'That email is',
    compose: values => {
      const address = values.email.trim()
      if (!address) return ''
      const subject = values.subject.trim()
      return subject
        ? `mailto:${address}?subject=${encodeURIComponent(subject)}`
        : `mailto:${address}`
    },
  },
  {
    id: 'wifi',
    label: 'Your Wifi',
    fields: [
      { name: 'ssid', label: 'Network name', placeholder: 'Shop Guest', type: 'text' },
      { name: 'password', label: 'Password', placeholder: 'Leave empty if open', type: 'text' },
    ],
    does: 'joins',
    long: 'That network is',
    compose: values => {
      const name = values.ssid.trim()
      if (!name) return ''
      // Separators carry meaning in this format, so escape them inside the name and password.
      const escape = text => text.replace(/([;,:"\\])/g, '\\$1')
      const password = values.password
      return password
        ? `WIFI:T:WPA;S:${escape(name)};P:${escape(password)};;`
        : `WIFI:T:nopass;S:${escape(name)};;`
    },
  },
  {
    id: 'text',
    label: 'Plain Text',
    fields: [
      { name: 'text', label: 'Text', placeholder: 'Anything you want to appear', type: 'text' },
    ],
    does: 'shows',
    long: 'That text is',
    compose: values => values.text.trim(),
  },
]

const EMPTY_VALUES = {
  url: '',
  phone: '',
  email: '',
  subject: '',
  ssid: '',
  password: '',
  text: '',
}

// The code on the page before anything is typed.
const EXAMPLE = {
  ...EMPTY_VALUES,
  url: new URL(SITE.origin).host.replace('www.', ''),
  phone: COMPANY_PHONE,
  email: SUPPORT_EMAIL,
  ssid: 'Shop Guest',
  text: 'Open until six today.',
}

const SIZES = [
  { id: 'small', label: 'Small', pixels: 512, note: 'Cards, table tents' },
  { id: 'medium', label: 'Medium', pixels: 1024, note: 'Flyers, menus' },
  { id: 'large', label: 'Large', pixels: 2048, note: 'Posters, signs' },
]

const PRESETS = [
  { id: 'classic', label: 'Black on White', dark: '#000000', light: '#ffffff' },
  { id: 'inverted', label: 'White on Black', dark: '#ffffff', light: '#000000' },
  { id: 'ink', label: 'Ink on Paper', dark: '#1c1c1a', light: '#f7f5f0' },
]

const NOTES = [
  {
    title: 'Scan it off your own screen before you print a thousand.',
    body: 'A code that fails does so for a reason worth finding now: too small on the page, too little contrast against what it is printed on, or an address that was mistyped.',
  },
  {
    title: 'Medium damage recovery is right for most codes.',
    body: 'Higher recovery makes the pattern denser. Go higher only if the code is going somewhere it will be rubbed, folded or rained on.',
  },
  {
    title: 'PNG for print, SVG for anything large.',
    body: 'PNG for anything you are sending to a printer or dropping into a document. SVG scales to a vehicle wrap or a banner without going soft.',
  },
  {
    title: 'Nothing leaves this page.',
    body: 'The code is drawn in your browser. What it points at is never sent anywhere, and the file is yours to keep, with no watermark and nothing to sign up for.',
  },
]

const download = (blob, filename) => {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(href)
}

/** A field name for the file, taken from what the code points at. */
function filenameFor(kind, payload) {
  const stem = payload
    .replace(/^[a-z]+:(\/\/)?/i, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .toLowerCase()
  return `qr-${stem || kind.id}`
}

// Redrawn on every keystroke: the preview is how the visitor spots a typo before printing.
export default function QRCodeGenerator({ tool }) {
  const toast = useToast()
  const handed = useHandedOver('url')
  const [kindId, setKindId] = useState('link')
  const [typed, setTyped] = useState({})
  const [presetId, setPresetId] = useState('classic')
  const [levelId, setLevelId] = useState('M')
  const [sizeId, setSizeId] = useState('medium')
  const [saving, setSaving] = useState(false)
  const [missing, setMissing] = useState(false)

  const values = { ...EMPTY_VALUES, url: handed, ...typed }
  const kind = KINDS.find(entry => entry.id === kindId)
  const preset = PRESETS.find(entry => entry.id === presetId)
  const size = SIZES.find(entry => entry.id === sizeId)
  const payload = kind.compose(values)
  const shown = payload || kind.compose(EXAMPLE)

  const { grid, error } = useMemo(() => {
    try {
      return { grid: encodeQr(shown, { level: levelId }) }
    } catch (cause) {
      // A RangeError is the encoder's own message about length and is shown as written.
      // Shown under the field, never as a toast: this runs on every keystroke.
      return { error: cause instanceof RangeError ? cause.message : faultMessage(cause, NOT_DRAWN) }
    }
  }, [shown, levelId])

  const change = event => {
    const { name, value } = event.target
    setTyped(held => ({ ...held, [name]: value }))
    setMissing(false)
  }

  const save = async format => {
    // The example is there to be looked at: a printed one would point at the wrong place.
    if (!payload) {
      setMissing(true)
      document.getElementById(`qr-${kind.fields[0].name}`)?.focus()
      return
    }
    if (!grid) return
    const options = { dark: preset.dark, light: preset.light }
    const stem = filenameFor(kind, payload)
    try {
      if (format === 'svg') {
        download(qrSvgBlob(grid, { ...options, scale: 8 }), `${stem}.svg`)
        return
      }
      setSaving(true)
      const blob = await qrPngBlob(grid, { ...options, width: size.pixels })
      // Some browsers return null instead of throwing when the canvas will not export.
      if (!blob) throw new Error(NOT_SAVED)
      download(blob, `${stem}.png`)
    } catch (cause) {
      toast(faultMessage(cause, NOT_SAVED), 'error')
    } finally {
      setSaving(false)
    }
  }

  const code = grid && <QRCode grid={grid} dark={preset.dark} light={preset.light} />

  return (
    <>
      <Band ground="white" className="tu-opening tu-qr">
        <div className="tu-qr-head">
          <h1>Make a QR code.</h1>
        </div>

        <Fields className="tu-qr-first">
          <TilePicker
            name="qr-kind"
            legend="What it should do"
            options={KINDS}
            current={kindId}
            onPick={id => {
              setKindId(id)
              setMissing(false)
            }}
          />
          {kind.fields.map((field, index) => (
            <div key={field.name}>
              <label htmlFor={`qr-${field.name}`}>{field.label}</label>
              <input
                id={`qr-${field.name}`}
                name={field.name}
                type={field.type}
                value={values[field.name]}
                onChange={change}
                placeholder={field.placeholder}
                aria-invalid={missing && index === 0 ? true : undefined}
                aria-describedby={missing && index === 0 ? 'qr-missing' : undefined}
              />
              {missing && index === 0 && (
                <p id="qr-missing" className="tu-error" role="alert">
                  Fill this in first, then download.
                </p>
              )}
            </div>
          ))}
          {error && (
            <p className="tu-error" role="alert">
              {error}
            </p>
          )}
        </Fields>

        <div className="tu-on-blue tu-qr-made">
          <div>
            {code}
            {grid ? (
              <p className="tu-qr-does">
                {payload ? `Scan it and a phone ${kind.does}` : `Example. This one ${kind.does}`}{' '}
                <b>{kind.id === 'wifi' ? values.ssid || EXAMPLE.ssid : shown}</b>
              </p>
            ) : (
              <p className="tu-too-long">{kind.long} too long for a QR code.</p>
            )}
            <div className="tu-acts">
              <button
                type="button"
                className="tu-act is-fill"
                onClick={() => save('png')}
                disabled={!grid || saving}
              >
                {saving ? 'Preparing…' : 'Download PNG'}
              </button>
              <button
                type="button"
                className="tu-act is-line"
                onClick={() => save('svg')}
                disabled={!grid}
              >
                Download SVG
              </button>
            </div>
            {grid && (
              <p className="tu-qr-facts">
                Holds {grid.bytes} of {maximumBytes(grid.level)} characters on a grid {grid.size} by{' '}
                {grid.size}.
              </p>
            )}
          </div>
        </div>

        <Fields className="tu-qr-more">
          <TilePicker
            name="qr-color"
            legend="Color"
            options={PRESETS}
            current={presetId}
            onPick={setPresetId}
          />
          <TilePicker
            name="qr-size"
            legend="Size"
            options={SIZES}
            current={sizeId}
            onPick={setSizeId}
            describe={option => `${option.note}, ${option.pixels}px`}
          />
          <TilePicker
            name="qr-level"
            legend="Damage it survives"
            options={LEVELS.filter(level => level.id !== 'L')}
            current={levelId}
            onPick={setLevelId}
            describe={option => `${Math.round(option.recovers * 100)}% obscured still scans`}
          />
          <p>{tool.lede}</p>
        </Fields>
      </Band>

      <Band ground="pale" className="tu-qr-print">
        <h2>Before you print</h2>
        {code && (
          <ul className="tu-qr-sizes" aria-hidden="true">
            {SIZES.map(entry => (
              <li key={entry.id}>
                {code}
                {entry.note}
              </li>
            ))}
          </ul>
        )}
        <RuledList items={NOTES.map(({ title, body }) => ({ title, detail: body }))} />
      </Band>

      <Closing text="I need something for people to land on when they scan this." />
    </>
  )
}
