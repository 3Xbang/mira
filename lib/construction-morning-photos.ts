/**
 * Server-only client for daily morning site photos.
 * Contract: internal/morning-photos-api.md (3Xbang/AI-3xbang public API).
 * Never import from a Client Component — the read token must stay on the server.
 *
 * GET {GL_CONSTRUCTION_API_BASE}/public/morning-photos?date=YYYY-MM-DD
 * Authorization: Bearer {GL_CONSTRUCTION_READ_TOKEN}
 *
 * Env (server-only, never NEXT_PUBLIC_):
 *   GL_CONSTRUCTION_API_BASE      e.g. https://winaii.com/api
 *   GL_CONSTRUCTION_READ_TOKEN    project-scoped read token (scope=morning_photos); 2BR fallback
 *   GL_CONSTRUCTION_READ_TOKEN_2BR    2-bedroom construction project token (MIRA NO.1 2-room)
 *   GL_CONSTRUCTION_READ_TOKEN_3BR    3-bedroom construction project token (3-room pool mira NO.1)
 *   GL_CONSTRUCTION_PROJECT_ID_2BR / _3BR   optional; drop payload if project.id mismatches
 *   GL_CONSTRUCTION_MIRA_PROJECT_ID   optional; only this Mira listing shows photos
 *   GL_CONSTRUCTION_PROJECT_ID    optional; drop the payload if project.id mismatches
 *   GL_CONSTRUCTION_READ_TOKEN_MAP    optional JSON {"mira-id":"token"} for extra listings
 *   GL_CONSTRUCTION_LOOKBACK_DAYS     optional, default 14 Bangkok calendar days
 *   GL_CONSTRUCTION_BEDROOM_BY_FLOOR  optional JSON {"1":2,"3":3} — floor_no → 2|3
 *   GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK=1  skip /uploads listing if API is down
 *
 * Morning means photos.photo_category = 'morning', not a clock window.
 * 200 + photos: [] is a quiet empty day. 401/403/404/5xx → [] (keep CMS progress).
 * Construction PR https://github.com/3Xbang/AI-3xbang/pull/2 may still be unmerged.
 */

export type MorningPhotoDay = {
  date: string
  urls: string[]
}

/** Public fields only. workItem is used for 2BR/3BR mapping, never rendered. */
export type SitePhoto = {
  url: string
  date: string
  floorNo: number | null
  workItem: string | null
  id: string | null
}

type FetchLike = typeof fetch

export type ConstructionPhotosConfig = {
  apiBase: string
  token: string
  tokenByMiraId: Record<string, string>
  miraProjectId: string
  expectedConstructionProjectId: string
  photoOrigin: string
  lookbackDays: number
}

/** Contract path relative to the API base (`https://winaii.com/api`). */
export const MORNING_PHOTOS_PATH = '/public/morning-photos'

const FETCH_MS = 5000
const REVALIDATE_SECONDS = 300
const DEFAULT_LOOKBACK = 14
const DEFAULT_API_BASE = 'https://winaii.com/api'

const SENSITIVE_KEY =
  /^(uploaded_by|uploader_name|username|full_name|foreman|reason|work_item|work_item_name|ticket_id|process|process_execution_id|material_id|floor_no)$/i

export function parseTokenMap(raw: string | undefined): Record<string, string> {
  if (!raw?.trim()) return {}
  const text = raw.trim()
  if (!text.startsWith('{')) return {}
  try {
    const obj = JSON.parse(text) as Record<string, unknown>
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string' && v.trim()) out[k.trim()] = v.trim()
    }
    return out
  } catch {
    return {}
  }
}

export function normalizeApiBase(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, '')
  if (!trimmed) return DEFAULT_API_BASE
  try {
    const u = new URL(trimmed)
    if (u.pathname === '' || u.pathname === '/') return `${u.origin}/api`
    return `${u.origin}${u.pathname}`.replace(/\/$/, '')
  } catch {
    return trimmed
  }
}

export function originFromApiBase(apiBase: string): string {
  try {
    const u = new URL(apiBase)
    const path = u.pathname.replace(/\/api\/?$/, '') || ''
    return `${u.origin}${path}`.replace(/\/$/, '')
  } catch {
    return apiBase.replace(/\/api\/?$/, '').replace(/\/$/, '')
  }
}

function envVal(env: NodeJS.Dict<string>, ...keys: string[]): string {
  for (const key of keys) {
    const v = env[key]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

export function getConstructionConfig(
  env: NodeJS.Dict<string> = process.env,
): ConstructionPhotosConfig | null {
  const apiBase = normalizeApiBase(
    envVal(env, 'GL_CONSTRUCTION_API_BASE', 'CONSTRUCTION_API_BASE') || DEFAULT_API_BASE,
  )
  const token = envVal(env, 'GL_CONSTRUCTION_READ_TOKEN', 'CONSTRUCTION_API_TOKEN')
  const tokenByMiraId = parseTokenMap(env.GL_CONSTRUCTION_READ_TOKEN_MAP)
  if (!token && Object.keys(tokenByMiraId).length === 0) return null

  const lookbackRaw = envVal(env, 'GL_CONSTRUCTION_LOOKBACK_DAYS')
  const lookbackParsed = Number.parseInt(lookbackRaw, 10)
  const lookbackDays =
    Number.isFinite(lookbackParsed) && lookbackParsed > 0
      ? Math.min(lookbackParsed, 60)
      : DEFAULT_LOOKBACK

  return {
    apiBase,
    token,
    tokenByMiraId,
    miraProjectId: envVal(env, 'GL_CONSTRUCTION_MIRA_PROJECT_ID'),
    expectedConstructionProjectId: envVal(env, 'GL_CONSTRUCTION_PROJECT_ID'),
    photoOrigin: envVal(env, 'GL_CONSTRUCTION_PHOTO_ORIGIN', 'CONSTRUCTION_PHOTO_ORIGIN')
      || originFromApiBase(apiBase),
    lookbackDays,
  }
}

export function resolvePhotoUrl(raw: string, photoOrigin: string): string | null {
  const url = raw.trim()
  if (!url) return null
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('//')) return `https:${url}`
  if (!photoOrigin) return url.startsWith('/') ? url : `/${url}`
  if (url.startsWith('/')) return `${photoOrigin}${url}`
  return `${photoOrigin}/${url}`
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const v = obj[key]
    if (typeof v === 'string' && v.trim()) return v.trim()
    if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  }
  return null
}

/** Calendar date in Asia/Bangkok (construction site timezone). */
export function toBangkokDate(value: string): string | null {
  const day = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  const parsed = Date.parse(day)
  if (Number.isNaN(parsed)) return null
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(parsed))
  } catch {
    return new Date(parsed).toISOString().slice(0, 10)
  }
}

export function bangkokToday(now?: Date): string {
  return (
    toBangkokDate((now ?? new Date()).toISOString()) ??
    (now ?? new Date()).toISOString().slice(0, 10)
  )
}

export function bangkokLookbackDates(now: Date, days: number): string[] {
  const today = bangkokToday(now)
  const start = Date.parse(`${today}T12:00:00+07:00`)
  if (Number.isNaN(start)) return [today]
  const out: string[] = []
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start - i * 24 * 3600 * 1000)
    const ymd = toBangkokDate(d.toISOString())
    if (ymd) out.push(ymd)
  }
  return out
}

function photoLooksMorning(photo: Record<string, unknown>): boolean {
  const cat = pickString(photo, ['photo_category', 'category'])
  if (!cat) return true
  return cat.toLowerCase() === 'morning'
}

function urlFromPhoto(photo: Record<string, unknown>, photoOrigin: string): string | null {
  const raw = pickString(photo, ['url', 'photo_url'])
  if (!raw) return null
  return resolvePhotoUrl(raw, photoOrigin)
}

function uniqueUrls(urls: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const u of urls) {
    if (seen.has(u)) continue
    seen.add(u)
    out.push(u)
  }
  return out
}

function constructionProjectId(payload: unknown): string | null {
  const root = asRecord(payload)
  const project = asRecord(root?.project)
  if (!project) return null
  const id = project.id
  if (typeof id === 'number' && Number.isFinite(id)) return String(id)
  if (typeof id === 'string' && id.trim()) return id.trim()
  return null
}

/**
 * Normalize the public morning-photos JSON into { date, urls }.
 * Only image URLs leave this function — no accounts, names, or process fields.
 */
export function parseMorningPhotoPayload(
  payload: unknown,
  photoOrigin: string,
  fallbackDate?: string,
): MorningPhotoDay[] {
  const root = asRecord(payload)
  if (!root) return []
  if (root.success === false) return []

  const photos = asArray(root.photos)
  if (!photos) return []

  const rootDate =
    (typeof root.date === 'string' ? toBangkokDate(root.date) : null) ??
    (fallbackDate ? toBangkokDate(fallbackDate) : null)

  const byDate = new Map<string, string[]>()
  for (const item of photos) {
    if (typeof item === 'string') {
      if (!rootDate) continue
      const resolved = resolvePhotoUrl(item, photoOrigin)
      if (resolved) {
        const list = byDate.get(rootDate) ?? []
        list.push(resolved)
        byDate.set(rootDate, list)
      }
      continue
    }
    const rec = asRecord(item)
    if (!rec || !photoLooksMorning(rec)) continue
    const date =
      (pickString(rec, ['report_date', 'date']) ? toBangkokDate(pickString(rec, ['report_date', 'date'])!) : null) ??
      (pickString(rec, ['taken_at', 'upload_time']) ? toBangkokDate(pickString(rec, ['taken_at', 'upload_time'])!) : null) ??
      rootDate
    if (!date) continue
    const url = urlFromPhoto(rec, photoOrigin)
    if (!url) continue
    const list = byDate.get(date) ?? []
    list.push(url)
    byDate.set(date, list)
  }

  return [...byDate.entries()]
    .map(([date, urls]) => ({ date, urls: uniqueUrls(urls) }))
    .filter((d) => d.urls.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
}

function floorNoOf(rec: Record<string, unknown>): number | null {
  const v = rec.floor_no ?? rec.floorNo
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim()) {
    const n = Number.parseInt(v, 10)
    return Number.isInteger(n) ? n : null
  }
  const process = asRecord(rec.process)
  if (process && typeof process.floor_no === 'number') return process.floor_no
  return null
}

/** Contract photo rows with floor_no / work_item kept only for 2BR/3BR mapping. */
export function parseSitePhotos(
  payload: unknown,
  photoOrigin: string,
  fallbackDate?: string,
): SitePhoto[] {
  const root = asRecord(payload)
  if (!root || root.success === false) return []
  const photos = asArray(root.photos)
  if (!photos) return []
  const rootDate =
    (typeof root.date === 'string' ? toBangkokDate(root.date) : null) ??
    (fallbackDate ? toBangkokDate(fallbackDate) : null)
  const out: SitePhoto[] = []
  for (const item of photos) {
    if (typeof item === 'string') {
      const url = resolvePhotoUrl(item, photoOrigin)
      if (url && rootDate) out.push({ url, date: rootDate, floorNo: null, workItem: null, id: null })
      continue
    }
    const rec = asRecord(item)
    if (!rec || !photoLooksMorning(rec)) continue
    const date =
      (pickString(rec, ['report_date', 'date']) ? toBangkokDate(pickString(rec, ['report_date', 'date'])!) : null) ??
      (pickString(rec, ['taken_at', 'upload_time']) ? toBangkokDate(pickString(rec, ['taken_at', 'upload_time'])!) : null) ??
      rootDate
    const url = urlFromPhoto(rec, photoOrigin)
    if (!date || !url) continue
    const idRaw = rec.id
    out.push({
      url,
      date,
      floorNo: floorNoOf(rec),
      workItem: pickString(rec, ['work_item', 'work_item_name']),
      id: idRaw == null ? null : String(idRaw),
    })
  }
  return out
}

export type TodaySitePhotos = {
  date: string
  source: 'api' | 'uploads' | 'none'
  photos: SitePhoto[]
}

export type TodayBedroomPhotos = {
  date: string
  two: SitePhoto[]
  three: SitePhoto[]
}

/** 2BR / 3BR each have their own construction project token. Do not share one dump. */
export function bedroomReadTokens(env: NodeJS.Dict<string> = process.env): {
  two: string | null
  three: string | null
} {
  const two =
    envVal(env, 'GL_CONSTRUCTION_READ_TOKEN_2BR', 'GL_CONSTRUCTION_READ_TOKEN_2BEDROOM') ||
    envVal(env, 'GL_CONSTRUCTION_READ_TOKEN', 'CONSTRUCTION_API_TOKEN')
  const three = envVal(env, 'GL_CONSTRUCTION_READ_TOKEN_3BR', 'GL_CONSTRUCTION_READ_TOKEN_3BEDROOM')
  return { two: two || null, three: three || null }
}

/**
 * Today's site photos for the 2BR / 3BR progress block.
 * Prefers the contract API; if it is undeployed, lists public /uploads for that Bangkok day.
 */
export async function getTodaySitePhotos(
  miraProjectId: string,
  options?: {
    env?: NodeJS.Dict<string>
    fetch?: FetchLike
    now?: Date
  },
): Promise<TodaySitePhotos> {
  const env = options?.env ?? process.env
  const now = options?.now ?? new Date()
  const date = bangkokToday(now)
  const fetchFn = options?.fetch ?? fetch
  const photoOrigin =
    (env.GL_CONSTRUCTION_PHOTO_ORIGIN ?? env.CONSTRUCTION_PHOTO_ORIGIN ?? '').trim().replace(/\/$/, '')
    || originFromApiBase(
      normalizeApiBase(envVal(env, 'GL_CONSTRUCTION_API_BASE', 'CONSTRUCTION_API_BASE') || DEFAULT_API_BASE),
    )

  const config = getConstructionConfig(env)
  const token = config ? tokenForMiraProject(config, miraProjectId) : null
  if (token && config) {
    const first = await getJson(fetchFn, morningPhotosUrl(config.apiBase, date), token)
    if (first.status === 'ok') {
      if (
        config.expectedConstructionProjectId &&
        constructionProjectId(first.body) &&
        constructionProjectId(first.body) !== config.expectedConstructionProjectId
      ) {
        return { date, source: 'none', photos: [] }
      }
      const photos = parseSitePhotos(first.body, config.photoOrigin, date).filter((p) => p.date === date)
      return { date, source: 'api', photos }
    }
  }

  if ((env.GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK ?? '').trim() === '1') {
    return { date, source: 'none', photos: [] }
  }

  const { fetchUploadsForDate } = await import('./construction-uploads-fallback')
  const photos = await fetchUploadsForDate(date, photoOrigin, fetchFn)
  return { date, source: photos.length ? 'uploads' : 'none', photos }
}

/**
 * Today on site: 2 Bedroom and 3 Bedroom photos from separate construction projects.
 * 3 Bedroom is only the 3-room pool project (token + optional project id). Never /uploads.
 */
export async function getTodayBedroomPhotos(
  options?: {
    env?: NodeJS.Dict<string>
    fetch?: FetchLike
    now?: Date
  },
): Promise<TodayBedroomPhotos> {
  const env = options?.env ?? process.env
  const now = options?.now ?? new Date()
  const date = bangkokToday(now)
  const fetchFn = options?.fetch ?? fetch
  const apiBase = normalizeApiBase(
    envVal(env, 'GL_CONSTRUCTION_API_BASE', 'CONSTRUCTION_API_BASE') || DEFAULT_API_BASE,
  )
  const photoOrigin =
    (env.GL_CONSTRUCTION_PHOTO_ORIGIN ?? env.CONSTRUCTION_PHOTO_ORIGIN ?? '').trim().replace(/\/$/, '')
    || originFromApiBase(apiBase)
  const tokens = bedroomReadTokens(env)
  const twoId = envVal(env, 'GL_CONSTRUCTION_PROJECT_ID_2BR')
  const threeId = envVal(env, 'GL_CONSTRUCTION_PROJECT_ID_3BR')
  const [two, three] = await Promise.all([
    photosForReadToken(fetchFn, apiBase, photoOrigin, date, tokens.two, twoId),
    photosForReadToken(fetchFn, apiBase, photoOrigin, date, tokens.three, threeId),
  ])
  return { date, two, three }
}

async function photosForReadToken(
  fetchFn: FetchLike,
  apiBase: string,
  photoOrigin: string,
  date: string,
  token: string | null,
  expectedProjectId: string,
): Promise<SitePhoto[]> {
  if (!token) return []
  const url = expectedProjectId
    ? morningPhotosUrlForProject(apiBase, expectedProjectId, date)
    : morningPhotosUrl(apiBase, date)
  const first = await getJson(fetchFn, url, token)
  if (first.status !== 'ok') return []
  const gotId = constructionProjectId(first.body)
  if (expectedProjectId && gotId && gotId !== expectedProjectId) return []
  return parseSitePhotos(first.body, photoOrigin, date).filter((p) => p.date === date)
}

function tokenForMiraProject(
  config: ConstructionPhotosConfig,
  miraProjectId: string,
): string | null {
  const mapped = config.tokenByMiraId[miraProjectId]
  if (mapped) return mapped
  if (config.miraProjectId && config.miraProjectId !== miraProjectId) return null
  if (Object.keys(config.tokenByMiraId).length > 0 && !config.token) return null
  return config.token || null
}

/**
 * Fetch morning photos for a Mira (public site) project id.
 * Returns [] when unconfigured, unmapped, undeployed, or the construction API fails.
 */
export async function getMorningPhotosForProject(
  miraProjectId: string,
  options?: {
    env?: NodeJS.Dict<string>
    fetch?: FetchLike
    now?: Date
  },
): Promise<MorningPhotoDay[]> {
  const env = options?.env ?? process.env
  const config = getConstructionConfig(env)
  if (!config) return []

  const token = tokenForMiraProject(config, miraProjectId)
  if (!token) return []

  const fetchFn = options?.fetch ?? fetch
  const now = options?.now ?? new Date()
  const dates = bangkokLookbackDates(now, config.lookbackDays)

  try {
    const first = await getJson(fetchFn, morningPhotosUrl(config.apiBase, dates[0]), token)
    if (first.status === 'down') return []
    const days: MorningPhotoDay[] = []
    if (first.status === 'ok') {
      if (
        config.expectedConstructionProjectId &&
        constructionProjectId(first.body) &&
        constructionProjectId(first.body) !== config.expectedConstructionProjectId
      ) {
        return []
      }
      days.push(...parseMorningPhotoPayload(first.body, config.photoOrigin, dates[0]))
    }

    const rest = dates.slice(1)
    if (rest.length === 0) return sortDays(days)

    const extras = await Promise.all(
      rest.map(async (date) => {
        const result = await getJson(fetchFn, morningPhotosUrl(config.apiBase, date), token)
        if (result.status !== 'ok') return [] as MorningPhotoDay[]
        return parseMorningPhotoPayload(result.body, config.photoOrigin, date)
      }),
    )
    for (const extra of extras) days.push(...extra)
    return sortDays(days)
  } catch {
    return []
  }
}

function sortDays(days: MorningPhotoDay[]): MorningPhotoDay[] {
  const merged = new Map<string, string[]>()
  for (const day of days) {
    const urls = merged.get(day.date) ?? []
    urls.push(...day.urls)
    merged.set(day.date, urls)
  }
  return [...merged.entries()]
    .map(([date, urls]) => ({ date, urls: uniqueUrls(urls) }))
    .filter((d) => d.urls.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function morningPhotosUrl(apiBase: string, date: string): string {
  const base = apiBase.replace(/\/$/, '')
  const url = new URL(`${base}${MORNING_PHOTOS_PATH}`)
  url.searchParams.set('date', date)
  return url.toString()
}

export function morningPhotosUrlForProject(apiBase: string, projectId: string, date: string): string {
  const base = apiBase.replace(/\/$/, '')
  const url = new URL(`${base}/public/projects/${encodeURIComponent(projectId)}/morning-photos`)
  url.searchParams.set('date', date)
  return url.toString()
}

type JsonResult =
  | { status: 'ok'; body: unknown }
  | { status: 'empty' }
  | { status: 'down' }

async function getJson(
  fetchFn: FetchLike,
  url: string,
  token: string,
): Promise<JsonResult> {
  let res: Response
  try {
    res = await fetchFn(url, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      ...(typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? { signal: AbortSignal.timeout(FETCH_MS) }
        : {}),
      next: { revalidate: REVALIDATE_SECONDS },
    } as RequestInit)
  } catch {
    return { status: 'down' }
  }

  if (res.status === 401 || res.status === 403 || res.status === 404 || res.status >= 500) {
    return { status: 'down' }
  }
  if (!res.ok) return { status: 'empty' }

  try {
    return { status: 'ok', body: await res.json() }
  } catch {
    return { status: 'empty' }
  }
}

/** Test helper: assert we never leak internal construction fields. */
export function payloadHasSensitiveKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(payloadHasSensitiveKeys)
  const rec = asRecord(value)
  if (!rec) return false
  return Object.keys(rec).some((k) => SENSITIVE_KEY.test(k)) ||
    Object.values(rec).some(payloadHasSensitiveKeys)
}
