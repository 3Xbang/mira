import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getProjectById, getProgressByProject } from '@/lib/db'
import { getMorningPhotosForProject } from '@/lib/construction-morning-photos'
import { mergeProgressTimeline } from '@/lib/progress-timeline'
import { t as tl } from '@/lib/types'
import ContactButton from '@/components/common/ContactButton'
import ProjectNav from '@/components/project/ProjectNav'
import ProgressTimeline from '@/components/project/ProgressTimeline'

export const dynamic = 'force-dynamic'

export default async function ProgressPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params
  const [project, updates, morning] = await Promise.all([
    getProjectById(id).catch(() => null),
    getProgressByProject(id).catch(() => []),
    getMorningPhotosForProject(id).catch(() => []),
  ])
  if (!project) notFound()

  const items = mergeProgressTimeline(updates, morning)
  const t = await getTranslations('project')
  const name = tl(project.name, locale)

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
        {items.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <div className="text-5xl mb-4">🏗️</div>
            <p>{t('noProgress')}</p>
          </div>
        ) : (
          <ProgressTimeline
            items={items}
            locale={locale}
            labels={{
              morningPhotos: t('morningPhotos'),
              photoCount: (count) => t('photoCount', { count }),
            }}
          />
        )}
      </div>

      <ContactButton whatsappNumber="66812345678" lineId="mira_samui" />
    </div>
  )
}
