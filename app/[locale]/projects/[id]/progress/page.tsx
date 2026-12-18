import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getProjectById, getProgressByProject } from '@/lib/db'
import { getTodaySitePhotos, bangkokToday } from '@/lib/construction-morning-photos'
import { assignBedroomGroups, parseFloorBedroomMap, withPlaceholders } from '@/lib/bedroom-groups'
import { t as tl } from '@/lib/types'
import ContactButton from '@/components/common/ContactButton'
import ProjectNav from '@/components/project/ProjectNav'
import ProgressTimeline from '@/components/project/ProgressTimeline'
import BedroomGalleries from '@/components/project/BedroomGalleries'
import { mergeProgressTimeline } from '@/lib/progress-timeline'

export const dynamic = 'force-dynamic'

export default async function ProgressPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  const [project, updates, today] = await Promise.all([
    getProjectById(id).catch(() => null),
    getProgressByProject(id).catch(() => []),
    getTodaySitePhotos(id).catch(() => ({
      date: bangkokToday(),
      source: 'none' as const,
      photos: [],
    })),
  ])
  if (!project) notFound()

  const floorMap = parseFloorBedroomMap(process.env.GL_CONSTRUCTION_BEDROOM_BY_FLOOR)
  const grouped = withPlaceholders(assignBedroomGroups(today.photos, floorMap))
  const items = mergeProgressTimeline(updates, [])
  const t = await getTranslations('project')
  const name = tl(project.name, locale)
  const dateObj = new Date(`${today.date}T12:00:00+07:00`)
  const dateLabel = Number.isNaN(dateObj.getTime())
    ? today.date
    : dateObj.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-gray-900 py-12 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-white/50 text-sm mb-1">{name}</p>
          <h1 className="text-3xl font-bold text-white">{t('progress')}</h1>
        </div>
      </div>

      <ProjectNav locale={locale} projectId={id} active="progress" />

      <div className="max-w-5xl mx-auto px-6 py-12">
        <BedroomGalleries
          dateLabel={dateLabel}
          two={grouped.two}
          three={grouped.three}
          usedPlaceholder={grouped.usedPlaceholder}
          labels={{
            twoBedroom: t('twoBedroom'),
            threeBedroom: t('threeBedroom'),
            todayOnSite: t('todayOnSite'),
            photoCount: (count) => t('photoCount', { count }),
            placeholderNote: t('placeholderNote'),
          }}
        />

        {items.length > 0 && (
          <ProgressTimeline
            items={items}
            locale={locale}
            labels={{
              morningPhotos: t('morningPhotos'),
              photoCount: (count) => t('photoCount', { count }),
            }}
          />
        )}

        {items.length === 0 && grouped.usedPlaceholder && today.photos.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p>{t('noProgress')}</p>
          </div>
        )}
      </div>

      <ContactButton whatsappNumber="66812345678" lineId="mira_samui" />
    </div>
  )
}
