import {
  bucketLabel,
  bucketTitle,
  compactCount,
  duration,
  fullCount,
  percent,
} from './AnalyticsFormatUtility.js'

/**
 * The traffic strip's cards, in order. `totals` may be missing while the reads are out. With
 * `unreachable` or `liveFailed` the counts are dashes, since a failed read is not zero visitors.
 */
export function trafficFiguresOf({
  grain,
  liveFailed = false,
  liveLoading,
  liveNow,
  liveWindow,
  loading,
  series,
  totals,
  unreachable = false,
  windowLabel,
}) {
  const drawn = key =>
    series.length > 1
      ? {
          kind: 'series',
          points: series.map(point => ({
            at: bucketLabel(point.bucket, grain),
            value: point[key] || 0,
            text: fullCount(point[key] || 0),
          })),
        }
      : null

  const visitors = totals?.visitors || 0
  const fresh = Math.min(totals?.new_visitors || 0, visitors)
  const back = Math.max(0, visitors - fresh)
  const sessions = totals?.sessions || 0
  const pageviews = totals?.pageviews || 0
  const bounced = Math.round((sessions * (totals?.bounce_rate || 0)) / 100)
  const stayed = Math.max(0, sessions - bounced)
  const perVisitor = visitors ? pageviews / visitors : 0
  const perSession = sessions ? pageviews / sessions : 0
  const busiest = series.length
    ? series.reduce((top, point) => (point.pageviews > top.pageviews ? point : top))
    : null

  const figures = [
    {
      key: 'live',
      label: 'Online Now',
      gloss:
        'People on the site right now, each counted once however many tabs, browsers or devices they have open on one connection.',
      value: String(liveNow),
      caption: 'updates as it happens',
      window: liveWindow,
      tone: liveNow > 0 ? 'accent' : 'plain',
      pulse: liveNow > 0,
      loading: liveLoading,
    },
    {
      key: 'visitors',
      label: 'Visitors',
      gloss: 'People, counted once each however often they came back.',
      value: compactCount(visitors),
      caption: `${compactCount(fresh)} first time`,
      window: windowLabel,
      loading,
      facts: [
        [compactCount(fresh), 'first time'],
        [compactCount(back), 'came back'],
        perVisitor ? [perVisitor.toFixed(1), 'pages each'] : null,
      ].filter(Boolean),
      room: visitors
        ? {
            kind: 'parts',
            parts: [
              {
                key: 'visitors',
                label: 'First time',
                value: fresh,
                text: compactCount(fresh),
                tone: 'accent',
              },
              { label: 'Came back', value: back, text: compactCount(back) },
            ],
          }
        : null,
    },
    {
      key: 'pageviews',
      label: 'Pageviews',
      gloss:
        'Every page a visit opened, each counted once in that visit however often it was reopened.',
      value: compactCount(pageviews),
      caption: perVisitor ? `${perVisitor.toFixed(1)} per visitor` : null,
      window: windowLabel,
      loading,
      facts: [
        perVisitor ? [perVisitor.toFixed(1), 'per visitor'] : null,
        perSession ? [perSession.toFixed(1), 'per session'] : null,
        busiest ? [bucketTitle(busiest.bucket, grain), 'busiest'] : null,
      ].filter(Boolean),
      room: drawn('pageviews'),
    },
    {
      key: 'sessions',
      label: 'Sessions',
      gloss: 'A visit, not a person. One person coming back twice is two.',
      value: compactCount(sessions),
      caption: perSession ? `${perSession.toFixed(1)} pages each` : null,
      window: windowLabel,
      loading,
      facts: [
        perSession ? [perSession.toFixed(1), 'pages each'] : null,
        [compactCount(bounced), 'left on the first page'],
        [duration(totals?.avg_session_ms), 'average length'],
      ].filter(Boolean),
      room: drawn('sessions'),
    },
    {
      key: 'avg',
      label: 'Avg Session',
      gloss: 'First hit to last, averaged across every session in the window.',
      value: duration(totals?.avg_session_ms),
      caption: sessions ? `across ${compactCount(sessions)} sessions` : null,
      window: windowLabel,
      loading,
    },
    {
      key: 'bounce',
      label: 'Bounce',
      gloss: 'The share of sessions that left after one page.',
      value: percent(totals?.bounce_rate),
      caption: sessions ? `${compactCount(bounced)} of ${compactCount(sessions)}` : null,
      window: windowLabel,
      loading,
      facts: [
        [compactCount(bounced), 'left on the first page'],
        [compactCount(stayed), 'opened another'],
      ],
      room: sessions
        ? {
            kind: 'parts',
            parts: [
              {
                key: 'bounce',
                label: 'Left after one',
                value: bounced,
                text: compactCount(bounced),
                tone: 'warn',
              },
              { label: 'Opened another', value: stayed, text: compactCount(stayed) },
            ],
          }
        : null,
    },
  ]
  return figures.map(figure =>
    (figure.key === 'live' ? liveFailed : unreachable)
      ? { ...figure, value: '—', caption: 'not answering', facts: [], room: null }
      : figure
  )
}
