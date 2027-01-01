export const ACCOUNT_ROLES = [
  { value: 'client', label: 'Client', can: 'Sees their own sites' },
  { value: 'staff', label: 'Staff', can: 'Sees every site' },
  { value: 'admin', label: 'Admin', can: 'Sees everything' },
]

export const ROLE_TONE = { admin: 'accent', staff: 'warn', client: 'plain' }

export const DOMAIN_NOTE =
  "Somebody who signs up with an address at a site's own domain joins that site on their own. A site added here stays however they signed up."
