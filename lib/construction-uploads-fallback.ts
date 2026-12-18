import type { SitePhoto } from './construction-morning-photos'
import { resolvePhotoUrl, toBangkokDate } from './construction-morning-photos'

const MONTHS: Record<string, string> = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
}

const LISTING_RE =
  /href="([^"]+)"[^>]*>.*?<\/a>\s+(\d{2}-[A-Za-z]{3}-\d{4})\s+(\d{2}:\d{2})/gi

/**
 * Nginx autoindex of https://winaii.com/uploads/.
 * Used only when GET /api/public/morning-photos is undeployed (404).
 * Listing times are treated as UTC; hour < 5 ≈ before noon Asia/Bangkok.
 * This is NOT photo_category=morning — replace with the contract API when it ships.
 */
export function parseUploadsListing(
  html: string,
  date: string,
  photoOrigin: string,
  morningUtcHourBefore = 5,
): SitePhoto[] {
  const out: SitePhoto[] = []
  const re = new RegExp(LISTING_RE.source, 'gi')
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const href = m[1]
    const listingDate = toIsoDate(m[2])
    const hour = Number.parseInt(m[3].slice(0, 2), 10)
    if (!href || listingDate !== date) continue
    if (!/\.(jpe?g|png|webp)$/i.test(href.split('?')[0])) continue
    if (Number.isFinite(hour) && hour >= morningUtcHourBefore) continue
    const path = /^https?:\/\//i.test(href)
      ? href
      : href.startsWith('/')
        ? href
        : `/uploads/${href.replace(/^\.\//, '')}`
    const url = resolvePhotoUrl(path, photoOrigin)
    if (!url) continue
    out.push({
      url,
      date,
      floorNo: null,
      workItem: null,
      id: href.split('/').pop() ?? null,
    })
  }
  return out
}

function toIsoDate(nginxDate: string): string | null {
  const m = nginxDate.match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/)
  if (!m) return null
  const month = MONTHS[m[2]]
  if (!month) return null
  return toBangkokDate(`${m[3]}-${month}-${m[1]}`)
}

export async function fetchUploadsForDate(
  date: string,
  photoOrigin: string,
  fetchFn: typeof fetch = fetch,
): Promise<SitePhoto[]> {
  const indexUrl = `${photoOrigin.replace(/\/$/, '')}/uploads/`
  let res: Response
  try {
    res = await fetchFn(indexUrl, {
      headers: { Accept: 'text/html' },
      ...(typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? { signal: AbortSignal.timeout(8000) }
        : {}),
      next: { revalidate: 300 },
    } as RequestInit)
  } catch {
    return []
  }
  if (!res.ok) return []
  try {
    const html = await res.text()
    return parseUploadsListing(html, date, photoOrigin)
  } catch {
    return []
  }
}
