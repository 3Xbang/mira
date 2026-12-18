import GalleryGrid from '@/components/project/GalleryGrid'
import { PLACEHOLDER_2BR, PLACEHOLDER_3BR } from '@/lib/bedroom-groups'

type Labels = {
  twoBedroom: string
  threeBedroom: string
  todayOnSite: string
  photoCount: (count: number) => string
  placeholderNote: string
}

export default function BedroomGalleries({
  dateLabel,
  two,
  three,
  usedPlaceholder,
  labels,
}: {
  dateLabel: string
  two: string[]
  three: string[]
  usedPlaceholder: boolean
  labels: Labels
}) {
  return (
    <section className="mb-16">
      <div className="flex items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm text-gray-400 mb-1">{dateLabel}</p>
          <h2 className="text-2xl font-bold text-gray-900">{labels.todayOnSite}</h2>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <BedroomColumn
          title={labels.twoBedroom}
          images={two}
          countLabel={countLabel(two, PLACEHOLDER_2BR, labels.photoCount)}
          placeholderNote={usedPlaceholder && two.includes(PLACEHOLDER_2BR) ? labels.placeholderNote : null}
        />
        <BedroomColumn
          title={labels.threeBedroom}
          images={three}
          countLabel={countLabel(three, PLACEHOLDER_3BR, labels.photoCount)}
          placeholderNote={usedPlaceholder && three.includes(PLACEHOLDER_3BR) ? labels.placeholderNote : null}
        />
      </div>
    </section>
  )
}

function countLabel(
  images: string[],
  placeholder: string,
  photoCount: (n: number) => string,
): string {
  const n = images.filter((u) => u !== placeholder).length
  return n > 0 ? photoCount(n) : ''
}

function BedroomColumn({
  title,
  images,
  countLabel,
  placeholderNote,
}: {
  title: string
  images: string[]
  countLabel: string
  placeholderNote: string | null
}) {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 pb-3">
        <h3 className="text-xl font-bold text-gray-900">{title}</h3>
        {countLabel ? <p className="text-xs text-gray-400 mt-1">{countLabel}</p> : null}
        {placeholderNote && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mt-3">{placeholderNote}</p>
        )}
      </div>
      <div className="px-5 pb-5">
        <GalleryGrid images={images} title={title} />
      </div>
    </div>
  )
}
