import { Monitor, Smartphone } from 'lucide-react'

export const STRATEGIES = [
  {
    key: 'mobile',
    label: 'Phone',
    Icon: Smartphone,
    conditions: 'Measured as a phone on a slow connection',
  },
  {
    key: 'desktop',
    label: 'Computer',
    Icon: Monitor,
    conditions: 'Measured as a computer on a fast connection',
  },
]

export const CATEGORIES = [
  { key: 'performance', label: 'Speed' },
  { key: 'accessibility', label: 'Accessibility' },
  { key: 'best_practices', label: 'Best practices' },
  { key: 'seo', label: 'SEO' },
]

export const METRICS = [
  { key: 'lcp_ms', label: 'Main content shows', unit: 'seconds' },
  { key: 'fcp_ms', label: 'First thing shows', unit: 'seconds' },
  { key: 'si_ms', label: 'Page looks finished', unit: 'seconds' },
  { key: 'tbt_ms', label: 'Time it ignores a tap', unit: 'ms' },
  { key: 'cls', label: 'Layout shift', unit: 'raw' },
]
