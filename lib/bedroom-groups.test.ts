import {
  PLACEHOLDER_2BR,
  PLACEHOLDER_3BR,
  assignBedroomGroups,
  bedroomFromWorkItem,
  parseFloorBedroomMap,
  withPlaceholders,
} from './bedroom-groups'
import type { SitePhoto } from './construction-morning-photos'

const p = (over: Partial<SitePhoto> & { url: string }): SitePhoto => ({
  date: '2026-12-18',
  floorNo: null,
  workItem: null,
  id: null,
  ...over,
})

describe('assignBedroomGroups', () => {
  it('maps floor_no through config, not as bedroom count', () => {
    const groups = assignBedroomGroups(
      [
        p({ url: '/a.jpg', floorNo: 1 }),
        p({ url: '/b.jpg', floorNo: 3 }),
      ],
      { 1: 2, 3: 3 },
    )
    expect(groups.two).toEqual(['/a.jpg'])
    expect(groups.three).toEqual(['/b.jpg'])
  })

  it('reads 2BR / 3BR from work_item text', () => {
    expect(bedroomFromWorkItem('Type A 2BR plaster')).toBe(2)
    expect(bedroomFromWorkItem('三卧 水电')).toBe(3)
    const groups = assignBedroomGroups([
      p({ url: '/a.jpg', workItem: '2 Bedroom ceiling' }),
      p({ url: '/b.jpg', workItem: '3BR wiring' }),
    ])
    expect(groups.two).toEqual(['/a.jpg'])
    expect(groups.three).toEqual(['/b.jpg'])
  })

  it('puts untagged and 2BR photos in 2 Bedroom; only confirmed 3BR in 3 Bedroom', () => {
    const groups = assignBedroomGroups([
      p({ url: '/1.jpg' }),
      p({ url: '/2.jpg' }),
      p({ url: '/3.jpg' }),
      p({ url: '/4.jpg' }),
      p({ url: '/5.jpg', workItem: '2BR plaster' }),
      p({ url: '/6.jpg', workItem: '三卧 水电' }),
    ])
    expect(groups.two).toEqual(['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg', '/5.jpg'])
    expect(groups.three).toEqual(['/6.jpg'])
  })

  it('parses GL_CONSTRUCTION_BEDROOM_BY_FLOOR JSON', () => {
    expect(parseFloorBedroomMap('{"1":2,"2":2,"3":3}')).toEqual({ 1: 2, 2: 2, 3: 3 })
    expect(parseFloorBedroomMap('nope')).toEqual({})
  })

  it('fills empty groups with replaceable placeholders', () => {
    const filled = withPlaceholders({ two: [], three: ['/x.jpg'] })
    expect(filled.two).toEqual([PLACEHOLDER_2BR])
    expect(filled.three).toEqual(['/x.jpg'])
    expect(filled.usedPlaceholder).toBe(true)
    expect(PLACEHOLDER_3BR).toContain('3-bedroom')
  })
})
