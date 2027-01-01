export const factOf = (page, ...labels) =>
  page.facts.find(fact => labels.includes(fact.label)).value
