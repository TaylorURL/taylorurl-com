// Each function here is sent to the page as text, so it can use nothing from outside itself.

/** Runs in the page before its own code: the same "random" picks each time, so a site that shuffles
 * its hero shows the same one every night. */
export function fixRandom() {
  let seed = 1
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Runs in the page: stops each large video on its sharpest frame, never a dark cut. */
export async function holdVideos() {
  const seek = (video, time) =>
    new Promise(done => {
      video.addEventListener('seeked', done, { once: true })
      setTimeout(done, 5000)
      video.currentTime = time
    })
  const detail = video => {
    // Read at the video's own size, since a smaller copy hides a smear.
    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight)
    const brush = canvas.getContext('2d', { willReadFrequently: true })
    brush.drawImage(video, 0, 0)
    const { data } = brush.getImageData(0, 0, canvas.width, canvas.height)
    let sum = 0
    for (let at = 4; at < data.length; at += 4) {
      if (Math.abs(data[at + 1] - data[at - 3]) > 24) sum++
    }
    return sum
  }
  for (const video of document.querySelectorAll('video')) {
    const isLarge = video.clientWidth * video.clientHeight > (innerWidth * innerHeight) / 2
    if (!isLarge || !Number.isFinite(video.duration)) continue
    // Some sites fade to another clip near a video's end, so the page isn't told about the search.
    for (const event of ['timeupdate', 'ended', 'pause']) {
      addEventListener(event, heard => heard.stopImmediatePropagation(), true)
    }
    video.play = () => Promise.resolve()
    video.pause()
    let best = { time: video.currentTime, score: -1 }
    try {
      // The first tenth and the last fifth are left out: that is where title cards are.
      for (let step = 2; step <= 16; step++) {
        const time = (video.duration * step) / 20
        await seek(video, time)
        const score = detail(video)
        if (score > best.score) best = { time, score }
      }
    } catch {
      // A video from another host can't be read, and stays on the frame it was stopped at.
    }
    await seek(video, best.time)
  }
}

/**
 * Runs in the page. Hides whatever sits over the page rather than in it, and
 * clicks nothing, so no consent is given and no form is touched.
 *
 * A layer goes when it is an open dialog, when it covers the middle of the page with the page's
 * own content underneath, or when it is a pinned notice about cookies or a mailing list. A header
 * or a call bar is none of those, and a pinned background has the content above it, not below.
 */
export function hidePopups() {
  const width = innerWidth
  const height = innerHeight
  const NOTICE =
    /\bcookies?\b|\bconsent\b|newsletter|subscribe|mailing list|\d+\s*% off|discount|promo code/i
  const hidden = new Set()

  const parentOf = node =>
    node.assignedSlot ?? node.parentElement ?? node.getRootNode().host ?? null
  const isShown = node =>
    node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    node.getBoundingClientRect().width > 0
  const hide = node => {
    node.style.setProperty('display', 'none', 'important')
    hidden.add(node)
  }
  const layerOf = node => {
    let layer = null
    for (let at = node; at && at !== document.body; at = parentOf(at)) {
      if (getComputedStyle(at).position === 'fixed') layer = at
    }
    return layer
  }
  const everything = root =>
    [...root.querySelectorAll('*')].flatMap(node =>
      node.shadowRoot ? [node, ...everything(node.shadowRoot)] : [node]
    )
  const isContent = node =>
    /^(IMG|VIDEO|CANVAS|SVG|PICTURE)$/i.test(node.tagName) ||
    [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim())

  const nodes = everything(document.body)

  for (const node of nodes) {
    const isDialog =
      node.matches('dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]') &&
      isShown(node)
    if (isDialog) {
      const box = node.getBoundingClientRect()
      const isInView =
        box.bottom > 0 && box.right > 0 && box.top < height && box.left < width && box.height > 0
      if (isInView) hide(layerOf(node) ?? node)
    }
  }

  // Five points around the middle; a layer has to hold most of them.
  const points = [
    [0.5, 0.5],
    [0.4, 0.4],
    [0.6, 0.4],
    [0.4, 0.6],
    [0.6, 0.6],
  ]
  const covering = new Map()
  for (const [x, y] of points) {
    const stack = document.elementsFromPoint(width * x, height * y)
    const layer = stack.length ? layerOf(stack[0]) : null
    if (!layer || hidden.has(layer)) continue
    const isOverContent = nodes.some(node => {
      if (layer.contains(node) || node.contains(layer) || layerOf(node) || !isContent(node)) {
        return false
      }
      const box = node.getBoundingClientRect()
      return box.top < height * 0.8 && box.bottom > height * 0.2 && isShown(node)
    })
    if (isOverContent) covering.set(layer, (covering.get(layer) ?? 0) + 1)
  }
  for (const [layer, count] of covering) if (count >= 3) hide(layer)

  for (const node of nodes) {
    if (getComputedStyle(node).position !== 'fixed' || !isShown(node)) continue
    const box = node.getBoundingClientRect()
    const isHeader = box.top <= 1 && box.height < height * 0.3 && node.querySelector('nav, a img')
    if (!isHeader && NOTICE.test(node.innerText ?? '')) hide(node)
    // The dimming sheet some popups draw beside themselves.
    const isScrim =
      hidden.size > 0 &&
      box.width >= width * 0.95 &&
      box.height >= height * 0.95 &&
      !node.innerText?.trim() &&
      !node.querySelector('img, video, canvas') &&
      getComputedStyle(node).pointerEvents !== 'none'
    if (isScrim) hide(node)
  }
  // An open popup also holds an empty strip at the right for the scrollbar it took away.
  if (hidden.size > 0) {
    document.documentElement.style.setProperty('scrollbar-gutter', 'auto', 'important')
    document.body.style.removeProperty('padding-right')
  }
}

/**
 * Runs in the page. Says what share of a PNG's height is a plain band along the bottom, where the
 * next section begins with empty space. It is read at full size, since a pixel can wrap a menu.
 */
export async function findStrip(source) {
  const image = new Image()
  image.src = `data:image/png;base64,${source}`
  await image.decode()
  const { width, height } = image
  const canvas = new OffscreenCanvas(width, height)
  const brush = canvas.getContext('2d', { willReadFrequently: true })
  brush.drawImage(image, 0, 0)
  const { data } = brush.getImageData(0, 0, width, height)
  const last = (width * height - 1) * 4
  const plainShare = row => {
    let plain = 0
    for (let at = row * width * 4; at < (row + 1) * width * 4; at += 4) {
      const isPlain = [0, 1, 2].every(channel => data[at + channel] === data[last + channel])
      if (isPlain) plain++
    }
    return plain / width
  }
  let top = height
  while (top > 0 && plainShare(top - 1) === 1) top--
  // Only a band with an edge right across it is a strip; the empty foot of a hero is not.
  const isStrip = top > 0 && top < height && plainShare(top - 1) < 0.1
  return isStrip ? (height - top) / height : 0
}

/** Runs in the page: remembers the text, pictures and controls that are whole in the view. */
export function markWhole() {
  window.wholeParts = [...document.querySelectorAll('body *')].filter(node => {
    const box = node.getBoundingClientRect()
    return (
      (node.matches('a, button, input, select, img, svg') ||
        [...node.childNodes].some(child => child.nodeType === 3 && child.data.trim())) &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      box.bottom > 0 &&
      box.top < innerHeight &&
      box.left >= 0 &&
      box.right <= innerWidth
    )
  })
}

/** Runs in the page: whether any of those now crosses the left or right edge. */
export function isAnyCut() {
  return window.wholeParts.some(node => {
    const box = node.getBoundingClientRect()
    return box.width > 0 && (box.left < -0.5 || box.right > innerWidth + 0.5)
  })
}

/**
 * Runs in the page. Names what shows it is broken although it answered: an error page's words on a
 * page with little else, or a picture that failed in a large part of the view.
 */
export function findFault(failedImages) {
  const words = `${document.title}\n${document.body.innerText}`.trim()
  const ERROR =
    /application error|something went wrong|(temporarily|currently|is) unavailable|under maintenance|(page|site|deployment)( \w+)* not found|bad gateway|access denied|verify(ing)? you are human|just a moment/i
  if (words.length < 800 && ERROR.test(words)) return `it shows an error: ${ERROR.exec(words)[0]}`

  const isLarge = node => {
    const box = node.getBoundingClientRect()
    const wide = Math.min(box.right, innerWidth) - Math.max(box.left, 0)
    const tall = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0)
    return wide > 0 && tall > 0 && wide * tall > innerWidth * innerHeight * 0.05
  }
  for (const node of document.querySelectorAll('*')) {
    const shown = `${node.currentSrc ?? ''} ${getComputedStyle(node).backgroundImage}`
    const failed = failedImages.find(url => shown.includes(url))
    if (failed && isLarge(node)) return `a main picture failed: ${failed}`
  }
  return null
}
