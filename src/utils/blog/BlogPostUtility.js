import { BLOG_SERIES_INDEX, BLOG_POSTS } from '../../constants/blog/BlogPostConstants.js'

export function findSeries(slug) {
  return BLOG_SERIES_INDEX.find(series => series.slug === slug) || null
}

/** What to read next: the rest of the series first, then the same category. */
export function relatedPosts(post, limit = 3) {
  if (!post) return []
  const sameSeries = BLOG_POSTS.filter(
    other => other.slug !== post.slug && other.series && other.series === post.series
  )
  const sameCategory = BLOG_POSTS.filter(
    other =>
      other.slug !== post.slug &&
      other.category === post.category &&
      !sameSeries.some(seriesPost => seriesPost.slug === other.slug)
  )
  return [...sameSeries, ...sameCategory].slice(0, limit)
}
