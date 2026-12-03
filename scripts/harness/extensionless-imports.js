// Lets a script import the site's modules under plain Node by adding `.js` to relative imports
// written without an extension.
import { registerHooks } from 'node:module'

/** Supplies the `.js` a relative import was written without, for the rest of the process. */
export function allowExtensionlessImports() {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const relative = specifier.startsWith('.')
      const spelled = relative && !/\.[a-z]+$/i.test(specifier) ? `${specifier}.js` : specifier
      return nextResolve(spelled, context)
    },
  })
}
