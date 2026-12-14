import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { fetchNewsItem } from '../shared/lib/api'
import { formatDate } from '../shared/lib/format'
import { getSiteBaseUrl, useDetailSeo } from '../shared/seo/PageSeo'
import { BodyText, Container, ErrorState, PageHero, Section, Spinner } from '../shared/ui/Section'

export function NewsDetailPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const query = useQuery({
    queryKey: ['news-item', slug, i18n.language],
    queryFn: () => fetchNewsItem(slug ?? ''),
    enabled: Boolean(slug),
  })
  const baseUrl = getSiteBaseUrl()
  const n = query.data
  useDetailSeo(
    n
      ? {
          title: `${n.title} — DiaspoBoost`,
          description: n.excerpt,
          ogType: 'article',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            headline: n.title,
            description: n.excerpt,
            datePublished: n.publishedAt ?? undefined,
            url: `${baseUrl}/actualites/${n.slug}`,
            publisher: {
              '@type': 'Organization',
              name: 'DiaspoBoost — Business Congo Consulting',
              logo: { '@type': 'ImageObject', url: `${baseUrl}/brand/logo-diaspoboost.png` },
            },
          },
        }
      : null,
  )

  if (query.isLoading) return <Spinner label={t('common.loading')} />
  if (query.isError || !n) {
    return (
      <Section>
        <Container>
          <ErrorState message={t('common.error')} onRetry={() => void query.refetch()} retryLabel={t('common.retry')} />
        </Container>
      </Section>
    )
  }

  return (
    <>
      <PageHero
        kicker={n.type === 'alerte' ? t('news.alerte') : t('news.communique')}
        title={n.title}
        lead={`${t('news.published')} ${formatDate(n.publishedAt, i18n.language)}`}
      />
      <Section>
        <Container className="max-w-3xl">
          <BodyText text={n.body} />
        </Container>
      </Section>
    </>
  )
}
