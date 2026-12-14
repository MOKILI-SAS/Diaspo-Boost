import { useTranslation } from 'react-i18next'
import { useUiStore } from '../../shared/lib/uiStore'
import type { ServiceDto } from '../../shared/types/api'

export function ServiceCard({ service }: { service: ServiceDto }) {
  const { t } = useTranslation()
  const openLancerModal = useUiStore((s) => s.openLancerModal)
  return (
    <article className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-base-300 bg-white shadow-sm transition-all hover:border-navy hover:shadow-md">
      {service.image ? (
        <div className="h-40 w-full overflow-hidden bg-navy">
          <img src={service.image} alt={service.title} className="h-full w-full object-cover" />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <div className="flex items-start justify-end">
            <span className="badge badge-outline border-navy text-navy">
              {service.isActive ? t('services.active') : t('services.soon')}
            </span>
          </div>
          <h3 className="font-display mt-3 text-xl font-bold text-navy">{service.title}</h3>
        </div>
        <button
          type="button"
          onClick={() => openLancerModal(service.slug)}
          className="btn btn-primary mt-6 w-full rounded-full"
        >
          {t('nav.start')}
        </button>
      </div>
    </article>
  )
}
