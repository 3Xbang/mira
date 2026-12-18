import type { SitePhoto } from './construction-morning-photos'

export type BedroomCount = 2 | 3

export type BedroomGalleries = {
  two: string[]
  three: string[]
}

/**
 * Construction morning photos have no bedroom / unit-type field.
 * Mapping order:
 *   1. GL_CONSTRUCTION_BEDROOM_BY_FLOOR JSON, e.g. {"1":2,"2":2,"3":3}
 *      (construction `floor_no` is building storey, not "2 Bedroom")
 *   2. work_item / process text: 2BR, 两卧, Type A → 2; 3BR, 三卧, Type B → 3
 *   3. Untagged photos split in sort order: first half → 2 Bedroom, rest → 3 Bedroom
 *
 * Override with env; do not treat floor number as bedroom count unless configured.
 */
export function parseFloorBedroomMap(raw: string | undefined): Record<number, BedroomCount> {
  if (!raw?.trim()) return {}
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>
    const out: Record<number, BedroomCount> = {}
    for (const [k, v] of Object.entries(obj)) {
      const floor = Number.parseInt(k, 10)
      const beds = Number(v)
      if (!Number.isInteger(floor) || (beds !== 2 && beds !== 3)) continue
      out[floor] = beds
    }
    return out
  } catch {
    return {}
  }
}

export function bedroomFromWorkItem(text: string | null | undefined): BedroomCount | null {
  if (!text) return null
  const s = text.toLowerCase()
  if (/(3\s*br|3-bed|3 bed|three bed|三卧|三房|type\s*b\b)/i.test(s)) return 3
  if (/(2\s*br|2-bed|2 bed|two bed|两卧|两房|type\s*a\b)/i.test(s)) return 2
  return null
}

export function assignBedroomGroups(
  photos: SitePhoto[],
  floorMap: Record<number, BedroomCount> = {},
): BedroomGalleries {
  const two: string[] = []
  const three: string[] = []
  const untagged: string[] = []

  for (const photo of photos) {
    if (!photo.url) continue
    let beds: BedroomCount | null = null
    if (photo.floorNo != null && floorMap[photo.floorNo]) {
      beds = floorMap[photo.floorNo]
    }
    if (beds == null) beds = bedroomFromWorkItem(photo.workItem)
    if (beds === 2) two.push(photo.url)
    else if (beds === 3) three.push(photo.url)
    else untagged.push(photo.url)
  }

  if (untagged.length) {
    const split = Math.ceil(untagged.length / 2)
    two.push(...untagged.slice(0, split))
    three.push(...untagged.slice(split))
  }

  return { two: unique(two), three: unique(three) }
}

function unique(urls: string[]): string[] {
  return [...new Set(urls)]
}

export const PLACEHOLDER_2BR = '/progress/placeholder-2-bedroom.svg'
export const PLACEHOLDER_3BR = '/progress/placeholder-3-bedroom.svg'

export function withPlaceholders(groups: BedroomGalleries): BedroomGalleries & { usedPlaceholder: boolean } {
  const two = groups.two.length ? groups.two : [PLACEHOLDER_2BR]
  const three = groups.three.length ? groups.three : [PLACEHOLDER_3BR]
  return {
    two,
    three,
    usedPlaceholder: groups.two.length === 0 || groups.three.length === 0,
  }
}
