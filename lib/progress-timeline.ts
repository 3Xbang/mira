import type { MultiLangText, ProgressUpdate } from './types'
import type { MorningPhotoDay } from './construction-morning-photos'

export type ProgressTimelineItem = {
  key: string
  date: string
  title: MultiLangText
  description: MultiLangText
  /** CMS / marketing gallery (already public). */
  marketingImages: string[]
  /** Morning site photos from the construction API (URLs only). */
  morningPhotos: string[]
}

export function calendarDate(value: string | undefined): string {
  if (!value) return ''
  const day = value.trim()
  const ymd = day.match(/^(\d{4}-\d{2}-\d{2})/)
  if (ymd) return ymd[1]
  const ym = day.match(/^(\d{4}-\d{2})(?:$|[^0-9])/)
  if (ym) return `${ym[1]}-01`
  const parsed = Date.parse(day)
  if (Number.isNaN(parsed)) return day
  return new Date(parsed).toISOString().slice(0, 10)
}

/**
 * Merge CMS marketing updates with morning site photos.
 * Days with photos get a timeline card; days without keep the CMS post.
 * Construction fields never appear here — only dates and image URLs.
 */
export function mergeProgressTimeline(
  updates: ProgressUpdate[],
  morning: MorningPhotoDay[],
): ProgressTimelineItem[] {
  const morningByDate = new Map<string, string[]>()
  for (const day of morning) {
    const date = calendarDate(day.date)
    if (!date || day.urls.length === 0) continue
    const existing = morningByDate.get(date) ?? []
    existing.push(...day.urls)
    morningByDate.set(date, existing)
  }

  const used = new Set<string>()
  const items: ProgressTimelineItem[] = []

  for (const update of updates) {
    const date = calendarDate(update.date) || update.date
    const photos = date ? (morningByDate.get(date) ?? []) : []
    if (date && photos.length) used.add(date)
    items.push({
      key: `cms-${update.id}`,
      date,
      title: update.title ?? {},
      description: update.description ?? {},
      marketingImages: Array.isArray(update.images) ? update.images.filter(Boolean) : [],
      morningPhotos: photos,
    })
  }

  for (const [date, urls] of morningByDate) {
    if (used.has(date)) continue
    items.push({
      key: `morning-${date}`,
      date,
      title: {},
      description: {},
      marketingImages: [],
      morningPhotos: urls,
    })
  }

  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}
