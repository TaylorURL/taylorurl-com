export function meanScore(projects, strategy) {
  const scores = projects.map(project => project.pagespeed?.[strategy]).filter(Number.isFinite)
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
}
