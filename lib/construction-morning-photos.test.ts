import {
  MORNING_PHOTOS_PATH,
  bangkokLookbackDates,
  getConstructionConfig,
  getMorningPhotosForProject,
  getTodayBedroomPhotos,
  getTodaySitePhotos,
  morningPhotosUrlForProject,
  morningPhotosUrl,
  originFromApiBase,
  parseMorningPhotoPayload,
  payloadHasSensitiveKeys,
  resolvePhotoUrl,
  toBangkokDate,
} from './construction-morning-photos'

const CONTRACT_PHOTO = {
  id: 101,
  url: 'https://winaii.com/uploads/1734500000_abc.jpg',
  taken_at: '2026-12-18T01:15:00.000Z',
  report_date: '2026-12-18',
  photo_category: 'morning',
  work_item: '绑扎钢筋',
  floor_no: 2,
  process: {
    code: 'C01',
    name: { zh: '绑扎钢筋', th: 'ผูกเหล็ก', en: null },
    floor_no: 2,
  },
}

function contractBody(over: Record<string, unknown> = {}) {
  return {
    success: true,
    timezone: 'Asia/Bangkok',
    morning: { source: 'photo_category', value: 'morning', label: 'Morning Check-in' },
    date: '2026-12-18',
    project: { id: 10, name: { zh: 'Mira Villa', th: 'มิรา วิลล่า' }, status: 'active' },
    count: 1,
    photos: [CONTRACT_PHOTO],
    ...over,
  }
}

describe('construction morning photos config', () => {
  it('requires a read token', () => {
    expect(getConstructionConfig({})).toBeNull()
    expect(
      getConstructionConfig({
        GL_CONSTRUCTION_API_BASE: 'https://winaii.com/api',
      }),
    ).toBeNull()
  })

  it('reads GL_CONSTRUCTION_API_BASE and GL_CONSTRUCTION_READ_TOKEN', () => {
    expect(
      getConstructionConfig({
        GL_CONSTRUCTION_READ_TOKEN: 'rt_abc',
        GL_CONSTRUCTION_MIRA_PROJECT_ID: 'mira-villa',
        GL_CONSTRUCTION_PROJECT_ID: '10',
      }),
    ).toMatchObject({
      apiBase: 'https://winaii.com/api',
      token: 'rt_abc',
      miraProjectId: 'mira-villa',
      expectedConstructionProjectId: '10',
      photoOrigin: 'https://winaii.com',
    })
  })

  it('appends /api when the base is only the origin', () => {
    expect(
      getConstructionConfig({
        GL_CONSTRUCTION_API_BASE: 'https://winaii.com',
        GL_CONSTRUCTION_READ_TOKEN: 'rt_abc',
      })?.apiBase,
    ).toBe('https://winaii.com/api')
  })

  it('builds the contract URL', () => {
    expect(MORNING_PHOTOS_PATH).toBe('/public/morning-photos')
    expect(morningPhotosUrl('https://winaii.com/api', '2026-12-18')).toBe(
      'https://winaii.com/api/public/morning-photos?date=2026-12-18',
    )
  })

  it('strips trailing /api for photo origin', () => {
    expect(originFromApiBase('https://winaii.com/api')).toBe('https://winaii.com')
  })
})

describe('parseMorningPhotoPayload', () => {
  const origin = 'https://winaii.com'

  it('reads the contract single-day body and keeps only image URLs', () => {
    const days = parseMorningPhotoPayload(contractBody(), origin)
    expect(days).toEqual([
      { date: '2026-12-18', urls: ['https://winaii.com/uploads/1734500000_abc.jpg'] },
    ])
    expect(payloadHasSensitiveKeys(days)).toBe(false)
    expect(JSON.stringify(days)).not.toContain('绑扎钢筋')
    expect(JSON.stringify(days)).not.toContain('C01')
    expect(JSON.stringify(days)).not.toContain('Foreman')
  })

  it('treats 200 + photos: [] as an empty day, not an error', () => {
    expect(
      parseMorningPhotoPayload(
        contractBody({ count: 0, photos: [] }),
        origin,
        '2026-12-18',
      ),
    ).toEqual([])
  })

  it('drops non-morning categories if they appear', () => {
    const days = parseMorningPhotoPayload(
      contractBody({
        photos: [
          { ...CONTRACT_PHOTO, photo_category: 'evening', url: 'https://winaii.com/uploads/e.jpg' },
          CONTRACT_PHOTO,
        ],
      }),
      origin,
    )
    expect(days[0]?.urls).toEqual(['https://winaii.com/uploads/1734500000_abc.jpg'])
  })

  it('resolves relative upload paths', () => {
    expect(resolvePhotoUrl('/uploads/x.jpg', origin)).toBe('https://winaii.com/uploads/x.jpg')
    expect(resolvePhotoUrl('https://winaii.com/uploads/x.jpg', origin)).toBe(
      'https://winaii.com/uploads/x.jpg',
    )
  })

  it('formats Bangkok calendar dates from UTC timestamps', () => {
    expect(toBangkokDate('2026-12-18')).toBe('2026-12-18')
    expect(toBangkokDate('2026-12-17T20:00:00.000Z')).toBe('2026-12-18')
  })
})

describe('getMorningPhotosForProject', () => {
  const env = {
    GL_CONSTRUCTION_API_BASE: 'https://winaii.com/api',
    GL_CONSTRUCTION_READ_TOKEN: 'secret-token',
    GL_CONSTRUCTION_LOOKBACK_DAYS: '1',
  }

  it('returns [] when the Mira listing is not the configured one', async () => {
    const fetchMock = jest.fn()
    await expect(
      getMorningPhotosForProject('other', {
        env: { ...env, GL_CONSTRUCTION_MIRA_PROJECT_ID: 'mira-villa' },
        fetch: fetchMock as unknown as typeof fetch,
      }),
    ).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns [] and does not keep fetching when the API is undeployed (404/500)', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 404 })
    await expect(
      getMorningPhotosForProject('mira-villa', {
        env: { ...env, GL_CONSTRUCTION_LOOKBACK_DAYS: '14' },
        fetch: fetchMock as unknown as typeof fetch,
      }),
    ).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('GETs the contract path with Bearer token and never NEXT_PUBLIC', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => contractBody(),
    })

    const days = await getMorningPhotosForProject('mira-villa', {
      env,
      fetch: fetchMock as unknown as typeof fetch,
      now: new Date('2026-12-18T03:00:00.000Z'),
    })

    expect(days).toEqual([
      { date: '2026-12-18', urls: ['https://winaii.com/uploads/1734500000_abc.jpg'] },
    ])
    expect(payloadHasSensitiveKeys(days)).toBe(false)

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe('https://winaii.com/api/public/morning-photos?date=2026-12-18')
    expect(init.headers.Authorization).toBe('Bearer secret-token')
    expect(String(url)).not.toContain('token=')
    expect(JSON.stringify(init)).not.toContain('NEXT_PUBLIC')
  })

  it('looks back additional Bangkok days after a successful first response', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      const date = new URL(url).searchParams.get('date')
      return {
        ok: true,
        status: 200,
        json: async () => {
          if (date === '2026-12-18') return contractBody()
          if (date === '2026-12-17') {
            return contractBody({
              date: '2026-12-17',
              photos: [
                {
                  ...CONTRACT_PHOTO,
                  url: 'https://winaii.com/uploads/yesterday.jpg',
                  report_date: '2026-12-17',
                  work_item: null,
                  process: null,
                  floor_no: null,
                },
              ],
            })
          }
          return contractBody({ date, count: 0, photos: [] })
        },
      }
    })

    const days = await getMorningPhotosForProject('mira-villa', {
      env: { ...env, GL_CONSTRUCTION_LOOKBACK_DAYS: '2' },
      fetch: fetchMock as unknown as typeof fetch,
      now: new Date('2026-12-18T03:00:00.000Z'),
    })

    expect(days.map((d) => d.date)).toEqual(['2026-12-18', '2026-12-17'])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('drops the payload when GL_CONSTRUCTION_PROJECT_ID does not match', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => contractBody(),
    })
    await expect(
      getMorningPhotosForProject('mira-villa', {
        env: { ...env, GL_CONSTRUCTION_PROJECT_ID: '99' },
        fetch: fetchMock as unknown as typeof fetch,
        now: new Date('2026-12-18T03:00:00.000Z'),
      }),
    ).resolves.toEqual([])
  })
})

describe('getTodayBedroomPhotos', () => {
  it('keeps 2BR and 3BR construction projects in separate galleries', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const auth = String((init?.headers as Record<string, string>)?.Authorization ?? '')
      if (url.includes('/public/projects/24/morning-photos') && auth.includes('token-3br')) {
        return {
          ok: true,
          status: 200,
          json: async () => contractBody({
            project: { id: 24, name: { zh: '3-room pool' }, status: 'active' },
            photos: [{ ...CONTRACT_PHOTO, id: 201, url: 'https://winaii.com/uploads/three.jpg' }],
          }),
        }
      }
      if (url.includes('/public/projects/10/morning-photos') && auth.includes('token-2br')) {
        return {
          ok: true,
          status: 200,
          json: async () => contractBody({
            project: { id: 10, name: { zh: '2-room' }, status: 'active' },
            photos: [{ ...CONTRACT_PHOTO, url: 'https://winaii.com/uploads/two.jpg' }],
          }),
        }
      }
      return { ok: false, status: 404 }
    })

    const result = await getTodayBedroomPhotos({
      env: {
        GL_CONSTRUCTION_API_BASE: 'https://winaii.com/api',
        GL_CONSTRUCTION_READ_TOKEN_2BR: 'token-2br',
        GL_CONSTRUCTION_READ_TOKEN_3BR: 'token-3br',
        GL_CONSTRUCTION_PROJECT_ID_2BR: '10',
        GL_CONSTRUCTION_PROJECT_ID_3BR: '24',
      },
      fetch: fetchMock as unknown as typeof fetch,
      now: new Date('2026-12-18T03:00:00.000Z'),
    })

    expect(result.two.map((p) => p.url)).toEqual(['https://winaii.com/uploads/two.jpg'])
    expect(result.three.map((p) => p.url)).toEqual(['https://winaii.com/uploads/three.jpg'])
    expect(morningPhotosUrlForProject('https://winaii.com/api', '24', '2026-12-18')).toContain(
      '/public/projects/24/morning-photos',
    )
  })

  it('does not put 2-room photos in 3 Bedroom when the 3BR token is missing', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => contractBody({
        photos: [{ ...CONTRACT_PHOTO, url: 'https://winaii.com/uploads/two.jpg' }],
      }),
    }))

    const result = await getTodayBedroomPhotos({
      env: {
        GL_CONSTRUCTION_API_BASE: 'https://winaii.com/api',
        GL_CONSTRUCTION_READ_TOKEN_2BR: 'token-2br',
        GL_CONSTRUCTION_PROJECT_ID_2BR: '10',
      },
      fetch: fetchMock as unknown as typeof fetch,
      now: new Date('2026-12-18T03:00:00.000Z'),
    })

    expect(result.two).toHaveLength(1)
    expect(result.three).toEqual([])
  })
})

describe('getTodaySitePhotos', () => {
  it('falls back to public /uploads when the morning-photos API is 404', async () => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/public/morning-photos')) {
        return { ok: false, status: 404 }
      }
      return {
        ok: true,
        status: 200,
        text: async () => `
          <a href="morning.jpeg">morning.jpeg</a>  18-Dec-2026 01:47  100
          <a href="afternoon.jpg">afternoon.jpg</a>  18-Dec-2026 06:18  100
        `,
      }
    })

    const result = await getTodaySitePhotos('mira-villa', {
      env: {
        GL_CONSTRUCTION_API_BASE: 'https://winaii.com/api',
        GL_CONSTRUCTION_READ_TOKEN: 'secret-token',
      },
      fetch: fetchMock as unknown as typeof fetch,
      now: new Date('2026-12-18T03:00:00.000Z'),
    })

    expect(result.source).toBe('uploads')
    expect(result.date).toBe('2026-12-18')
    expect(result.photos.map((p) => p.url)).toEqual([
      'https://winaii.com/uploads/morning.jpeg',
    ])
  })
})

describe('bangkokLookbackDates', () => {
  it('includes today and previous Bangkok calendar days', () => {
    expect(bangkokLookbackDates(new Date('2026-12-18T03:00:00.000Z'), 3)).toEqual([
      '2026-12-18',
      '2026-12-17',
      '2026-12-16',
    ])
  })
})
