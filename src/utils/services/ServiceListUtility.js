export const withPath = list =>
  list.map(service => ({ ...service, path: `/services/${service.slug}` }))

export const bySlug = (list, slugs) =>
  slugs.map(slug => list.find(service => service.slug === slug))
