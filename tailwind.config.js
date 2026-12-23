/**
 * A colour in a custom property that still takes an opacity modifier like `bg-accent/60`.
 * Tailwind can't add alpha to a variable, so color-mix applies it at paint time.
 */
function tinted(property) {
  return ({ opacityValue }) => {
    // Without a modifier Tailwind passes a `--tw-*-opacity` variable, not a number; anything that
    // isn't a number means full strength.
    const alpha = Number(opacityValue)
    if (!Number.isFinite(alpha)) return `var(${property})`
    return `color-mix(in srgb, var(${property}) ${alpha * 100}%, transparent)`
  }
}

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}', '!./src/**/__tests__/**'],
  // Words from the copy and the code that happen to be utility names, and are never used as one.
  blocklist: [
    '!grid',
    '!visible',
    'blur',
    'container',
    'contents',
    'filter',
    'grow',
    'invisible',
    'resize',
    'ring',
    'shrink',
    'static',
    'table',
    'transform',
    'transition',
    'visible',
  ],
  // Nothing uses these, and each one adds its variables to every element.
  corePlugins: {
    backdropFilter: false,
    borderSpacing: false,
    contain: false,
    filter: false,
    gradientColorStops: false,
    scrollSnapType: false,
  },
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: tinted('--accent'),
          hi: tinted('--accent-hi'),
        },
        ink: {
          DEFAULT: tinted('--ink'),
          soft: tinted('--ink-soft'),
          mute: tinted('--ink-mute'),
          faint: tinted('--ink-faint'),
          paper: tinted('--paper-ink'),
        },
        paper: {
          DEFAULT: tinted('--paper'),
          soft: tinted('--paper-ink-soft'),
        },
        bg: tinted('--bg'),
      },
      // The metric-matched fallback in src/styles/index.css, so lines don't move when Geist loads.
      fontFamily: {
        sans: ['Geist', '"Geist Fallback"', 'system-ui', 'sans-serif'],
        display: ['Geist', '"Geist Fallback"', 'system-ui', 'sans-serif'],
        mono: [
          '"Geist Mono"',
          '"Geist Mono Fallback"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
      letterSpacing: {
        tightest: '-0.045em',
      },
      // The stylesheet's own curves, named here so the utility and the custom property can't drift.
      transitionTimingFunction: {
        'out-soft': 'var(--ease-out-soft)',
      },
    },
  },
  plugins: [],
}
