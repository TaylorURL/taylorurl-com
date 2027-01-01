/**
 * How each picture of the register is framed. `size` is the height of the view in the model's own
 * units at `to`, the point it looks at. The stills in `public/images/register/` are drawn from the
 * same numbers, so a still and the live model line up.
 */
export const REGISTER_VIEWS = {
  hero: {
    width: 700,
    height: 640,
    yaw: 27,
    pitch: 16,
    size: 79,
    to: [3.5, 23, 9],
    open: 0.7,
    apart: 0,
  },
  open: {
    width: 640,
    height: 640,
    yaw: 24,
    pitch: 14,
    size: 95,
    to: [3, 28.5, 5],
    open: 0.8,
    apart: 1,
  },
  keys: {
    width: 640,
    height: 400,
    yaw: -18,
    pitch: 38,
    size: 34,
    to: [-1, 20, 7],
    open: 0,
    apart: 0,
  },
}

/** The widths each still is saved at. */
export const REGISTER_STILL_WIDTHS = [720, 1280]

/**
 * A still's address.
 * @param {string} name `open`, `keys`, or the `still` of a row on the price board.
 */
export const registerStillSrc = (name, width) => `/images/register/${name}-${width}.webp`

/** The studio's logo, for the drawer's front. */
export const REGISTER_LOGO = '/images/TaylorURL-Logo.webp'
