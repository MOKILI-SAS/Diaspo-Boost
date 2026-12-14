import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BILANS } from '../data/bilans'
import { BilanCard } from '../features/bilans/BilanCard'
import { fetchBilans } from '../shared/lib/api'
import { Container, PageHero, Section } from '../shared/ui/Section'

export function BilansPage() {
  const { t } = useTranslation()
  const query = useQuery({ queryKey: ['bilans'], queryFn: fetchBilans, initialData: BILANS })
  const bilans = query.data ?? BILANS
  return (
    <>
      <PageHero kicker={t('bilans.kicker')} title={t('bilans.title')} lead={t('bilans.lead')} />
      <Section>
        <Container className="grid gap-6 lg:grid-cols-2">
          {bilans.map((doc) => (
            <BilanCard key={doc.slug} doc={doc} />
          ))}
        </Container>
      </Section>
    </>
  )
}
