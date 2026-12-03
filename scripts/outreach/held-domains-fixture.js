// The held-domain list the checks use. The real list stays in the database because this repo is
// public; every domain here is under the reserved `.example` so none can be a real company.

import { installHeldDomains } from '../../lib/utils/outreach/prospects/ExclusionUtility.js'

/** Domains the fixture holds off outreach, standing in for the real list. */
export const HELD_FIXTURE = Object.freeze([
  'readymixyard.example',
  'heldplumbing.example',
  'heldstorage.example',
  'fencecraft.example',
  'helddentistry.example',
  'heldpainting.example',
  'heldlogistics.example',
  'heldmaterials.example',
])

/** Install the fixture list, so the rules will answer. */
export function installFixtureHeldDomains() {
  installHeldDomains([...HELD_FIXTURE])
}
