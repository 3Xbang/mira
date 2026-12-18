import { t as tl } from '@/lib/types'
import type { ProgressTimelineItem } from '@/lib/progress-timeline'
import GalleryGrid from '@/components/project/GalleryGrid'

type Labels = {
  morningPhotos: string
  photoCount: (count: number) => string
}

export default function ProgressTimeline({
  items,
  locale,
  labels,
}: {
  items: ProgressTimelineItem[]
  locale: string
  labels: Labels
}) {
  return (
    <div className="relative">
      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-100 hidden md:block" />

      <div className="space-y-12">
        {items.map((item) => {
          const fallbackTitle = item.morningPhotos.length ? labels.morningPhotos : ''
          const title = tl(item.title, locale) || fallbackTitle
          const desc = tl(item.description, locale)
          const dateObj = item.date ? new Date(`${item.date}T12:00:00+07:00`) : null
          const showDay = item.morningPhotos.length > 0
          const dateStr = dateObj && !Number.isNaN(dateObj.getTime())
            ? dateObj.toLocaleDateString(locale, {
                year: 'numeric',
                month: 'long',
                ...(showDay ? { day: 'numeric' } : {}),
              })
            : item.date
          const photoTotal = item.morningPhotos.length + item.marketingImages.length

          return (
            <div key={item.key} className="md:pl-16 relative">
              <div className="hidden md:flex absolute left-0 top-1 w-12 h-12 bg-ocean-blue rounded-full items-center justify-center text-white font-bold text-xs shadow-md">
                {dateObj && !Number.isNaN(dateObj.getTime())
                  ? dateObj.toLocaleDateString(locale, { month: 'short' })
                  : '📸'}
              </div>

              <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-6 pb-4">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="text-xl font-bold text-gray-900">{title}</h2>
                    <span className="text-sm text-gray-400 shrink-0">{dateStr}</span>
                  </div>
                  {desc && (
                    <p className="text-gray-600 mt-2 leading-relaxed">{desc}</p>
                  )}
                  {photoTotal > 0 && (
                    <p className="text-xs text-gray-400 mt-2">{labels.photoCount(photoTotal)}</p>
                  )}
                </div>

                {item.morningPhotos.length > 0 && (
                  <div className="px-6 pb-6">
                    {item.marketingImages.length > 0 && (
                      <p className="text-sm font-medium text-gray-700 mb-3">{labels.morningPhotos}</p>
                    )}
                    <GalleryGrid images={item.morningPhotos} title={title || labels.morningPhotos} />
                  </div>
                )}

                {item.marketingImages.length > 0 && (
                  <div className="px-6 pb-6">
                    <GalleryGrid images={item.marketingImages} title={title} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
