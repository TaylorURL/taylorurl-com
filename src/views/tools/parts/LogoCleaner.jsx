import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Band } from '@components/site/Band'
import { Closing } from '@components/site/Closing'
import { Fields } from '@components/site/Fields'
import { RuledList } from '@components/site/RuledList'
import {
  REACHES,
  backgroundOf,
  coverage,
  cutout,
  flatten,
  monochrome,
  trim,
} from '@utils/tools/CutoutUtility'
import { exampleLogo } from '@utils/tools/ExampleLogoUtility'
import { zipBlob } from '@utils/tools/ZipUtility'
import { useToast } from '@hooks/chrome/useToast'
import { faultMessage } from '@utils/errors/FaultUtility'
import { FilePick } from './FilePick'
import TilePicker from './TilePicker'

const NOT_AN_IMAGE =
  'That file could not be opened as an image. Try a PNG, JPG or WebP export of the logo.'

const NOT_BUILT =
  'The logo files could not be built. Try the download again, or a smaller export of the logo.'

// Pixels. The preview is worked small so sliders redraw smoothly; the download uses the full-size file.
const PREVIEW_EDGE = 460

const VARIANTS = [
  {
    id: 'transparent',
    name: 'logo.png',
    label: 'Transparent',
    hint: 'The one to use almost everywhere.',
    always: true,
    build: image => image,
  },
  {
    id: 'black',
    name: 'logo-black.png',
    label: 'Solid Black',
    hint: 'For pale backgrounds, faxes, and one-color print.',
    build: image => monochrome(image, [0, 0, 0]),
  },
  {
    id: 'white',
    name: 'logo-white.png',
    label: 'Solid White',
    hint: 'For dark headers, photographs, and signage.',
    build: image => monochrome(image, [255, 255, 255]),
  },
  {
    id: 'on-white',
    name: 'logo-on-white.png',
    label: 'On White',
    hint: 'For anywhere that will not take a transparent file.',
    build: image => flatten(image, [255, 255, 255]),
  },
  {
    id: 'on-black',
    name: 'logo-on-black.png',
    label: 'On Black',
    hint: 'For checking the edges hold up on a dark ground.',
    build: image => flatten(image, [0, 0, 0]),
  },
]

const NOTE = `What is in this folder

logo.png            The logo with its background removed. Use this one unless
                    something refuses a transparent file.
logo-black.png      The same shape in solid black, for pale grounds and
                    one-color printing.
logo-white.png      The same shape in solid white, for dark headers and photos.
logo-on-white.png   Flattened onto white, for anywhere transparency is refused.
logo-on-black.png   Flattened onto black, which is where a bad cutout shows.

Open logo-on-black.png first. If the edges look clean there, they will look
clean anywhere.
`

const NOTES = [
  {
    title: 'Check it on black.',
    body: 'A cutout that looks clean on white can still carry a pale rim. Open the on-black version first: if the edges hold up there, they hold up anywhere.',
  },
  {
    title: 'A rim of the old background left behind?',
    body: 'Raise how much to take. For a photographed or scanned logo with a soft edge, raise the edge softness instead.',
  },
  {
    title: 'Nothing leaves this page.',
    body: 'The logo is opened and worked on in your browser. It is never uploaded, so the only copy stays where it already was.',
  },
]

// The checker greys are fixed, not theme colours: in the site's dark greys a working cutout looks broken.
// White art vanishes on the checker and black art on black, so the ground is a choice.
const BACKDROPS = [
  {
    id: 'checks',
    label: 'Checker',
    style: {
      backgroundImage: 'repeating-conic-gradient(#d8d8d8 0% 25%, #f4f4f4 0% 50%)',
      backgroundSize: '16px 16px',
    },
  },
  { id: 'white', label: 'White', style: { backgroundColor: '#ffffff' } },
  { id: 'black', label: 'Black', style: { backgroundColor: '#101010' } },
]

/** An image element from a file, and the pixels behind it. */
function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(NOT_AN_IMAGE))
    }
    image.src = url
  })
}

/** The image as pixels, no larger than `edge` on its longest side. */
function pixelsOf(image, edge) {
  const scale = edge ? Math.min(1, edge / Math.max(image.width, image.height)) : 1
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, width, height)
  return context.getImageData(0, 0, width, height)
}

/** Pixels back to a PNG. */
function toPng({ data, width, height }) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}

const hex = ([r, g, b]) => `#${[r, g, b].map(c => c.toString(16).padStart(2, '0')).join('')}`

// Runs entirely in the browser: the artwork is never uploaded.
// The background is read off the art's border, so dropping a file and downloading works with the defaults.
export default function LogoCleaner({ tool }) {
  const toast = useToast()
  const { state: handed } = useLocation()
  const [image, setImage] = useState(null)
  const [example, setExample] = useState(null)
  const [fault, setFault] = useState(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [backdrop, setBackdrop] = useState('checks')
  const [chosen, setChosen] = useState(() => new Set(['transparent', 'black', 'white']))
  const [settings, setSettings] = useState({
    background: null,
    tolerance: 0.12,
    softness: 0.06,
    reach: 'outside',
    unmix: true,
    trim: true,
  })

  const shown = image ?? example
  const source = useMemo(() => (shown ? pixelsOf(shown, PREVIEW_EDGE) : null), [shown])

  // Memoized because a new array each render would redo the whole cut while a slider moves.
  const background = useMemo(
    () => settings.background || (source ? backgroundOf(source) : [255, 255, 255]),
    [settings.background, source]
  )

  const preview = useMemo(() => {
    if (!source) return null
    const lifted = cutout(source, { ...settings, background })
    return settings.trim ? trim(lifted) : lifted
  }, [source, settings, background])

  const kept = preview ? coverage(preview) : 0

  // Shown under the picture, not in a toast, so it stays while the visitor finds another file.
  const take = useCallback(async file => {
    if (!file) return
    setFault(null)
    try {
      const loaded = await readImage(file)
      setImage(loaded)
      setSettings(held => ({ ...held, background: null }))
    } catch (cause) {
      setFault(faultMessage(cause, NOT_AN_IMAGE))
    }
  }, [])

  // Drawn in the browser, which has the canvas and the font it needs.
  useEffect(() => {
    let left = false
    exampleLogo().then(drawn => {
      if (!left) setExample(drawn)
    })
    return () => {
      left = true
    }
  }, [])

  // A logo dropped on the page that lists the tools.
  useEffect(() => {
    if (handed?.file instanceof File) take(handed.file)
  }, [handed, take])

  const set = (key, value) => setSettings(held => ({ ...held, [key]: value }))

  const toggleVariant = id =>
    setChosen(held => {
      const next = new Set(held)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // For a logo whose border is not the colour behind it.
  const pickAt = event => {
    if (!picking || !source) return
    const box = event.currentTarget.getBoundingClientRect()
    // The picture is fitted inside its box, so the box has margins that are not the picture.
    const scale = Math.min(box.width / source.width, box.height / source.height)
    const x = Math.floor(
      (event.clientX - box.left - (box.width - source.width * scale) / 2) / scale
    )
    const y = Math.floor(
      (event.clientY - box.top - (box.height - source.height * scale) / 2) / scale
    )
    if (x < 0 || y < 0 || x >= source.width || y >= source.height) return
    const at = (y * source.width + x) * 4
    set('background', [source.data[at], source.data[at + 1], source.data[at + 2]])
    setPicking(false)
  }

  const save = async () => {
    if (!image) return
    setBusy(true)
    try {
      const full = pixelsOf(image, 0)
      const lifted = cutout(full, { ...settings, background })
      const cut = settings.trim ? trim(lifted) : lifted

      const wanted = VARIANTS.filter(v => v.always || chosen.has(v.id))
      const files = await Promise.all(
        wanted.map(async variant => {
          const blob = await toPng(variant.build(cut))
          return { name: variant.name, bytes: new Uint8Array(await blob.arrayBuffer()) }
        })
      )
      files.push({ name: 'how-to-use-these.txt', bytes: new TextEncoder().encode(NOTE) })

      const href = URL.createObjectURL(zipBlob(files))
      const link = document.createElement('a')
      link.href = href
      link.download = 'logo-files.zip'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(href)
    } catch (cause) {
      // The button just resets with nothing on the page, so a toast says why (unreadable canvas or out of memory).
      toast(faultMessage(cause, NOT_BUILT), 'error')
    } finally {
      setBusy(false)
    }
  }

  const ground = BACKDROPS.find(entry => entry.id === backdrop) || BACKDROPS[0]

  return (
    <>
      <Band ground="white" className="tu-opening is-long tu-logo">
        <h1>Lift a logo off its background.</h1>
        <p className="tu-opening-lead">{tool.lede}</p>

        <div className="tu-logo-file">
          <FilePick
            onPick={take}
            label={image ? 'Choose a Different Logo' : 'Drop a Logo Here or Choose a File'}
          />
          {fault && (
            <Fields>
              <p className="tu-error" role="alert">
                {fault}
              </p>
            </Fields>
          )}
        </div>

        <div className="tu-logo-stage">
          <figure className="tu-on-blue">
            <figcaption>{image ? 'Your file' : 'Example file'}</figcaption>
            <Pixels
              pixels={source}
              label={image ? 'Your logo as it came' : 'An example logo on a white box'}
              className={picking ? 'is-picking' : undefined}
              onClick={pickAt}
            />
          </figure>
          <figure style={ground.style} className={`is-on-${ground.id}`}>
            <figcaption>Lifted off</figcaption>
            <Pixels pixels={preview} label="The logo with its background removed" />
          </figure>
        </div>

        <div className="tu-logo-under">
          <div>
            <Fields className="tu-logo-slides">
              <Slider
                id="logo-tolerance"
                label="How much to take"
                value={settings.tolerance}
                onChange={value => set('tolerance', value)}
              />
              <Slider
                id="logo-softness"
                label="Edge softness"
                value={settings.softness}
                max={0.3}
                onChange={value => set('softness', value)}
              />
            </Fields>
            <div className="tu-logo-pick">
              <button
                type="button"
                onClick={() => setPicking(!picking)}
                aria-pressed={picking}
                className={`tu-act ${picking ? 'is-fill' : 'is-line'}`}
              >
                {picking ? 'Click the File' : 'Pick the Background'}
              </button>
              {settings.background && (
                <button
                  type="button"
                  onClick={() => set('background', null)}
                  className="tu-act is-text"
                >
                  Back to Automatic
                </button>
              )}
            </div>
            {image && kept > 0.97 && (
              <p>
                Almost nothing was removed. The background may not be a flat color, or the artwork
                may already run to every edge.
              </p>
            )}
            {image && kept < 0.1 && (
              <p>
                Only {Math.round(kept * 100)}% of the picture is left, which usually means the
                artwork is close in color to what it is sitting on. Lower how much to take, or pick
                the background off the file. A logo the same color as its background cannot be
                separated from it by color alone.
              </p>
            )}
          </div>
          <div>
            <div className="tu-logo-grounds" role="group" aria-label="Look at it on">
              {BACKDROPS.map(entry => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setBackdrop(entry.id)}
                  aria-pressed={entry.id === ground.id}
                  className={entry.id === ground.id ? 'is-on' : undefined}
                >
                  <i style={entry.style} aria-hidden="true" />
                  {entry.label}
                </button>
              ))}
            </div>
            <p className="tu-logo-facts">
              {preview && (
                <>
                  {shown.width} by {shown.height}. {Math.round(kept * 100)}% of the frame kept. Took
                  out <i style={{ background: hex(background) }} aria-hidden="true" />{' '}
                  {hex(background)}.
                </>
              )}
            </p>
          </div>
        </div>

        <Fields className="tu-logo-set">
          <div>
            <TilePicker
              name="logo-reach"
              legend="What counts as background"
              options={REACHES}
              current={settings.reach}
              onPick={id => set('reach', id)}
              describe={entry => entry.hint}
            />
            <Toggle on={settings.trim} onChange={() => set('trim', !settings.trim)}>
              Crop to the Artwork
            </Toggle>
            <Toggle on={settings.unmix} onChange={() => set('unmix', !settings.unmix)}>
              Clean the Edge Color
            </Toggle>
          </div>

          <div>
            <fieldset className="tu-tool-picks is-described">
              <legend>What goes in the folder</legend>
              <div>
                {VARIANTS.map(variant => (
                  <label key={variant.id} className="tu-tile">
                    <input
                      type="checkbox"
                      name="logo-variants"
                      value={variant.id}
                      checked={variant.always || chosen.has(variant.id)}
                      disabled={variant.always}
                      onChange={() => toggleVariant(variant.id)}
                    />
                    <span>
                      {variant.label}
                      <small>{variant.hint}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              onClick={save}
              disabled={!image || busy}
              className="tu-act is-fill"
            >
              {busy ? 'Building…' : 'Download the Logo Files'}
            </button>
            {!image && <p className="tu-hint">Choose a logo first. The one above is an example.</p>}
          </div>
        </Fields>
      </Band>

      <Band ground="navy" className="tu-logo-notes">
        <h2>Getting a clean edge</h2>
        <RuledList items={NOTES.map(({ title, body }) => ({ title, detail: body }))} />
      </Band>

      <Closing text="My logo only exists as a picture on a white box. Can you help?" />
    </>
  )
}

/** Pixels on a canvas, sized to them. */
function Pixels({ pixels, label, ...rest }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !pixels) return
    canvas.width = pixels.width
    canvas.height = pixels.height
    canvas
      .getContext('2d')
      .putImageData(new ImageData(pixels.data, pixels.width, pixels.height), 0, 0)
  }, [pixels])

  return <canvas ref={canvasRef} role="img" aria-label={label} width="460" height="400" {...rest} />
}

function Slider({ id, label, value, onChange, max = 0.6 }) {
  return (
    <div className="tu-slider">
      <label htmlFor={id}>{label}</label>
      <span>{Math.round((value / max) * 100)}</span>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={max / 100}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
      />
    </div>
  )
}

/** A setting that is on or off. */
function Toggle({ on, onChange, children }) {
  return (
    <label className="tu-tile">
      <input type="checkbox" checked={on} onChange={onChange} />
      {children}
    </label>
  )
}
