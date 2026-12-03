/**
 * The cold sender's letters, derived from the chain files under ./chains.
 * Letter ids must never change: each sent message stores its id, so a renamed id orphans its history.
 */

import { createChains } from 'chainwork/core'
import { CHAINS } from '../../constants/outreach/chains/ChainConstants.js'
import { SEGMENTS, segmentOf } from './SegmentUtility.js'

/** The chains, their letters, and everything read off both. */
export const CHAIN_REGISTRY = createChains({ chains: CHAINS, segments: SEGMENTS, segmentOf })

/** The chains themselves, for a console that lists them. */
export { CHAINS }

export const {
  VARIANTS,
  VARIANT_STATUSES,
  WEIGHT_MAX,
  letterSourceOf,
  stepOf,
  sendsAt,
  familyOf,
  familyHeld,
  familyAhead,
  fits,
  pickVariant,
  liveAhead,
  withSettings,
  wouldEmptySegment,
  variantById,
} = CHAIN_REGISTRY

/** The chain a letter id belongs to, looked up rather than read off its name. */
export const chainOfVariant = CHAIN_REGISTRY.chainOf

/** The chain a business is on: the one claiming its source, else the intro. */
export const chainForProspect = CHAIN_REGISTRY.chainFor

/** The day a step of a chain falls due, counted from the first letter. */
export const dueDayOf = CHAIN_REGISTRY.dueAt
