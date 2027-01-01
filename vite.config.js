import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { readdirSync } from 'node:fs'
import feedPlugin from './vite/services/plugins/FeedPluginService.js'
import headOrderPlugin from './vite/services/plugins/HeadOrderPluginService.js'
import inlineScriptPlugin from './vite/services/plugins/InlineScriptPluginService.js'
import llmsPlugin from './vite/services/plugins/LLMSPluginService.js'
import sitemapPlugin from './vite/services/plugins/SitemapPluginService.js'
import pageScriptPlugin from './vite/services/plugins/PageScriptPluginService.js'
import prerenderPlugin from './vite/services/plugins/PrerenderPluginService.js'
import reviewSchemaPlugin from './vite/services/plugins/ReviewSchemaPluginService.js'
import siteHeadPlugin from './vite/services/plugins/SiteHeadPluginService.js'
import siteStaticPlugin from './vite/services/plugins/SiteStaticPluginService.js'
import { IS_SECOND_SITE, SITE } from './lib/constants/site/CurrentSiteConstants.js'
import { dayIn } from './lib/utils/time/ZoneUtility.js'

// Stamped at build time in Central time: a year read in the browser could differ from the
// prerendered markup and break hydration. `lib/constants/time/BuiltConstants.js` reads it.
process.env.BUILD_YEAR = dayIn().slice(0, 4)

// The captures saved at twice the width, so a page asks only for the ones that exist.
const SHARP_CAPTURES = readdirSync(new URL('./public/portfolio', import.meta.url))
  .filter(file => file.endsWith('-2x.webp'))
  .map(file => `/portfolio/${file}`)
  .join(' ')

// API functions only run on Vercel, so the dev server proxies `/api` to the live deployment.
// Set `API_ORIGIN` to point it elsewhere, such as a `vercel dev`.
const API_PROXY = {
  '/api': {
    target: process.env.API_ORIGIN || SITE.origin,
    changeOrigin: true,
    secure: true,
  },
}

export default defineConfig({
  server: { proxy: API_PROXY },
  // Bundled at startup: discovered late, Vite re-bundles mid-session and the charts load a second
  // copy of React ("ReactSharedInternals.H").
  optimizeDeps: {
    include: [
      'recharts',
      '@supabase/supabase-js',
      'dompurify',
      'three',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/geometries/RoundedBoxGeometry.js',
    ],
  },
  preview: { proxy: API_PROXY },
  // Substituted as a literal so CurrentSiteConstants.js constant-folds and the other site's data is
  // dropped. Only this member: defining all of `process.env` would ship React's dev build.
  define: {
    'process.env.SITE': JSON.stringify(process.env.SITE ?? 'taylorurl'),
    'process.env.BUILD_YEAR': JSON.stringify(process.env.BUILD_YEAR),
    'import.meta.env.SHARP_CAPTURES': JSON.stringify(SHARP_CAPTURES),
  },
  plugins: [
    react(),
    // First: it writes the page's inline scripts in, and they carry site tokens.
    pageScriptPlugin(),
    // Next: it fills in the origin the review-schema plugin then looks the
    // business node up by, and cuts that node entirely for a site that has none.
    siteHeadPlugin(),
    reviewSchemaPlugin(),
    sitemapPlugin(),
    feedPlugin(),
    llmsPlugin(),
    inlineScriptPlugin(),
    headOrderPlugin(),
    prerenderPlugin(),
    // Last: it adjusts `public/` for this site and reads the pages the prerender just wrote.
    siteStaticPlugin(),
  ],
  resolve: {
    alias: {
      // taylorurl.com's stylesheet is the shared one plus its own look.
      '@look': path.resolve(
        __dirname,
        IS_SECOND_SITE ? 'src/styles/site.css' : 'src/styles/taylorurl.css'
      ),
      '@components': path.resolve(__dirname, 'src/components'),
      '@hooks': path.resolve(__dirname, 'src/hooks'),
      '@views': path.resolve(__dirname, 'src/views'),
      '@constants': path.resolve(__dirname, 'src/constants'),
      '@utils': path.resolve(__dirname, 'src/utils'),
      '@models': path.resolve(__dirname, 'src/models'),
      '@services': path.resolve(__dirname, 'src/services'),
      '@context': path.resolve(__dirname, 'src/context'),
      '@app': path.resolve(__dirname, 'src'),
      '@lib': path.resolve(__dirname, 'lib'),
    },
  },
  build: {
    // Pinned, since the default moves with Vite versions. Every module-capable browser runs es2022.
    target: 'es2022',
    // Keeps preload tags; the prerender gives them low priority. The motion chunk needs its tag
    // because the boot delays the entry import.
    modulePreload: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'framer-motion': ['framer-motion'],
        },
      },
    },
  },
})
