/**
 * Re-exports chainwork/core/prospects/address.js. Server-only: it uses DNS to check
 * whether a domain takes mail, so it is imported by path, not from the core barrel.
 */

export * from 'chainwork/core/prospects/address.js'
