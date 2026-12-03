// Server only: reads the Google key. The browser gets keyless googleusercontent links.
// Google requires a photo to be shown with its authors' names, so authors travel with every photo.

const PLACE_DETAILS = 'https://places.googleapis.com/v1/places/'
const PLACES_BASE = 'https://places.googleapis.com/v1/'

// Every photo is a separate billed request.
export const PHOTOS_SHOWN = 4

// Twice the width the photo is drawn at.
const PHOTO_WIDTH = 640

const PLACES_TIMEOUT_MS = 8_000

/**
 * Up to `take` loadable photo addresses for one Google listing. A refused listing throws with
 * Google's status but not its body, which can echo the key.
 * @param {string} placeId The listing's Google place id.
 * @param {{key: string, fetcher?: typeof fetch, take?: number}} options
 * @returns {Promise<PlacePhoto[]>}
 * @typedef {object} PlacePhoto
 * @property {string} uri
 * @property {number|null} width
 * @property {number|null} height
 * @property {Array<{name: string, uri: string|null}>} by
 */
export async function placePhotos(placeId, { key, fetcher = fetch, take = PHOTOS_SHOWN }) {
  const listed = await listingPhotos(placeId, { key, fetcher })
  return photoAddresses(listed, { key, fetcher, take })
}

/**
 * Google's photo descriptors for one listing. Worth caching; the addresses expire and are not.
 * A refusal throws with Google's status on `status` so a caller can tell a throttle from a fault.
 * @param {string} placeId The listing's Google place id.
 * @param {{key: string, fetcher?: typeof fetch}} options
 * @returns {Promise<Array<object>>} Google's own photo objects.
 */
export async function listingPhotos(placeId, { key, fetcher = fetch }) {
  const listing = await fetcher(`${PLACE_DETAILS}${encodeURIComponent(placeId)}`, {
    signal: AbortSignal.timeout(PLACES_TIMEOUT_MS),
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'photos' },
  })
  if (!listing.ok) {
    const refused = new Error(`places answered ${listing.status}`)
    refused.status = listing.status
    throw refused
  }
  const body = await listing.json()
  return (Array.isArray(body?.photos) ? body.photos : []).filter(
    photo => typeof photo?.name === 'string' && photo.name
  )
}

/**
 * Descriptors as loadable addresses; a photo that fails or has gone stale is left out.
 * @param {Array<object>} photos Descriptors from `listingPhotos`.
 * @param {{key: string, fetcher?: typeof fetch, take?: number}} options
 */
export async function photoAddresses(photos, { key, fetcher = fetch, take = PHOTOS_SHOWN }) {
  const wanted = (Array.isArray(photos) ? photos : [])
    .filter(photo => typeof photo?.name === 'string' && photo.name)
    .slice(0, take)
  const found = await Promise.allSettled(wanted.map(photo => photoAt(photo, { key, fetcher })))
  return found.filter(one => one.status === 'fulfilled' && one.value).map(one => one.value)
}

// skipHttpRedirect returns the photo's address instead of redirecting to the image.
async function photoAt(photo, { key, fetcher }) {
  const answer = await fetcher(
    `${PLACES_BASE}${photo.name}/media?maxWidthPx=${PHOTO_WIDTH}&skipHttpRedirect=true`,
    {
      signal: AbortSignal.timeout(PLACES_TIMEOUT_MS),
      headers: { 'X-Goog-Api-Key': key },
    }
  )
  if (!answer.ok) return null
  const body = await answer.json()
  if (typeof body?.photoUri !== 'string' || !body.photoUri) return null
  return {
    uri: body.photoUri,
    width: photo.widthPx ?? null,
    height: photo.heightPx ?? null,
    by: (photo.authorAttributions ?? [])
      .filter(author => author?.displayName)
      .map(author => ({ name: author.displayName, uri: author.uri ?? null })),
  }
}
