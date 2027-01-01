export const fence = rects => [['#bfe0ee', '0 0 24 18'], ['#6fa25a', '0 13 24 5'], ...rects]

/** Somebody from the shoulders up, hair and all. */
export const head = (ground, shirt, hair) => [
  ['#' + ground, '0 0 24 18'],
  ['#' + shirt, '5 15 14 3 7 14 10 1'],
  ['#b9774f', '10 12 4 3'],
  ['#c98a60', '8 4 8 9'],
  ...hair,
  ['#2a1a14', '10 7 1 1 13 7 1 1'],
  ['#8a4a34', '11 10 2 1'],
]

export const longHair = (main, ends) =>
  head('f3dfd6', '4a1f3d', [
    [main, '7 2 10 3 6 3 2 9 16 3 2 9'],
    [ends, '6 11 2 3 16 11 2 3 5 13 2 2 17 13 2 2'],
  ])
