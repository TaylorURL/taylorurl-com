import { qrSvg } from '@utils/tools/QRRenderUtility'

/** A code drawn as vectors, so it is sharp at any size. The markup is made of numbers and colours only. */
export function QRCode({ grid, dark, light }) {
  return (
    <div
      className="tu-code"
      dangerouslySetInnerHTML={{ __html: qrSvg(grid, { scale: 8, dark, light }) }}
    />
  )
}
