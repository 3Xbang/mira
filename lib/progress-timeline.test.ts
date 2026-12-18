import { calendarDate, mergeProgressTimeline } from './progress-timeline'
import type { ProgressUpdate } from './types'

const cms = (over: Partial<ProgressUpdate> & { id: string; date: string }): ProgressUpdate => ({
  project_id: 'mira',
  images: [],
  title: { en: 'Foundation' },
  description: { en: 'Piles in' },
  created_at: '2026-09-01T00:00:00.000Z',
  ...over,
})

describe('mergeProgressTimeline', () => {
  it('keeps marketing updates when there are no morning photos', () => {
    const items = mergeProgressTimeline(
      [cms({ id: '2026-09', date: '2026-09-01', images: ['https://cdn/m.jpg'] })],
      [],
    )
    expect(items).toHaveLength(1)
    expect(items[0].marketingImages).toEqual(['https://cdn/m.jpg'])
    expect(items[0].morningPhotos).toEqual([])
  })

  it('adds a day card for morning photos without a CMS post', () => {
    const items = mergeProgressTimeline([], [
      { date: '2026-12-18', urls: ['https://winaii.com/uploads/a.jpg'] },
    ])
    expect(items).toEqual([
      {
        key: 'morning-2026-12-18',
        date: '2026-12-18',
        title: {},
        description: {},
        marketingImages: [],
        morningPhotos: ['https://winaii.com/uploads/a.jpg'],
      },
    ])
  })

  it('attaches same-day morning photos onto a CMS update', () => {
    const items = mergeProgressTimeline(
      [cms({ id: 'u1', date: '2026-12-18', images: ['https://cdn/m.jpg'] })],
      [{ date: '2026-12-18', urls: ['https://winaii.com/uploads/a.jpg'] }],
    )
    expect(items).toHaveLength(1)
    expect(items[0].morningPhotos).toEqual(['https://winaii.com/uploads/a.jpg'])
    expect(items[0].marketingImages).toEqual(['https://cdn/m.jpg'])
  })

  it('sorts newest first and leaves unmatched CMS months in place', () => {
    const items = mergeProgressTimeline(
      [cms({ id: '2026-09', date: '2026-09-01' })],
      [{ date: '2026-12-18', urls: ['https://winaii.com/uploads/a.jpg'] }],
    )
    expect(items.map((i) => i.date)).toEqual(['2026-12-18', '2026-09-01'])
  })
})

describe('calendarDate', () => {
  it('normalizes ISO and year-month values', () => {
    expect(calendarDate('2026-12-18T08:00:00.000Z')).toBe('2026-12-18')
    expect(calendarDate('2026-09')).toBe('2026-09-01')
  })
})
