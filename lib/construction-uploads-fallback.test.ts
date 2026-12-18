import { parseUploadsListing } from './construction-uploads-fallback'

const HTML = `
<html><head><title>Index of /uploads/</title></head><body>
<a href="../">../</a>
<a href="1797558471715_r8rhw3.jpeg">1797558471715_r8rhw3.jpeg</a>  18-Dec-2026 01:47  5039866
<a href="1797570746220_pmaxf7.jpg">1797570746220_pmaxf7.jpg</a>      18-Dec-2026 05:12   216256
<a href="old.jpg">old.jpg</a>                                          17-Dec-2026 01:00    1000
<a href="notes.txt">notes.txt</a>                                      18-Dec-2026 01:47     120
</body></html>
`

describe('parseUploadsListing', () => {
  it('keeps only that calendar day’s morning-hour image files', () => {
    const photos = parseUploadsListing(HTML, '2026-12-18', 'https://winaii.com')
    expect(photos.map((p) => p.url)).toEqual([
      'https://winaii.com/uploads/1797558471715_r8rhw3.jpeg',
    ])
    expect(photos[0].date).toBe('2026-12-18')
  })
})
