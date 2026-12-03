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
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: tinted('--accent'),
          hi: tinted('--accent-hi'),
          lo: tinted('--accent-lo'),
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
        // Black under either setting, not the page ground at an alpha.
        scrim: tinted('--scrim-ink'),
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
        'in-out-soft': 'var(--ease-in-out-soft)',
      },
      animation: {
        // Same curve and 0.25s as page changes, so new rows and new pages move alike.
        'fade-in-up': 'fadeInUp 0.25s var(--ease-out-soft) forwards',
        marquee: 'marquee 28s linear infinite',
        // How long the home page shows each review; the bar under the quotes fills over this.
        'review-hold': 'reviewHold 7s linear forwards',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        reviewHold: {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'scaleX(1)' },
        },
      },
    },
  },
  plugins: [],
}
