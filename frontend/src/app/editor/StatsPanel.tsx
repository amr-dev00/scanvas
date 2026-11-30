import { useQuery } from '@tanstack/react-query'
import { useI18n } from '../../i18n/i18n'
import { api } from '../../lib/api'
import { keys } from '../../lib/codes'
import type { ScanStats } from '../../lib/codes'

export function StatsPanel({ id }: { id: string }) {
  const { t } = useI18n()
  const query = useQuery({
    queryKey: keys.stats(id),
    queryFn: async () => (await api<{ stats: ScanStats }>(`/codes/${id}/stats`)).stats,
  })

  if (query.isPending) return <p className="muted">{t('common.loading')}</p>
  if (!query.data) {
    return (
      <div className="stats">
        <p role="alert">{t('errors.generic')}</p>
        <button type="button" className="btn btn-sm" onClick={() => query.refetch()}>
          {t('common.retry')}
        </button>
      </div>
    )
  }

  const { total, days } = query.data
  const busiest = Math.max(0, ...days.map((d) => d.count))

  return (
    <div className="stats">
      <p className="h3 num">{t('stats.total', { n: total })}</p>
      {busiest === 0 ? (
        <p className="muted">{t('stats.none')}</p>
      ) : (
        <figure className="stats-figure">
          <figcaption className="field-hint">{t('stats.caption')}</figcaption>
          {/* The picture; the table below says the same in words. Time runs left to right in both languages. */}
          <div className="stat-bars" dir="ltr" aria-hidden="true">
            {days.map((d) => (
              <span key={d.date} className="stat-bar" title={`${d.date}: ${d.count}`} style={{ height: `${(d.count / busiest) * 100}%` }} />
            ))}
          </div>
          <div className="sr-only">
            <table>
              <caption>{t('stats.caption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('stats.day')}</th>
                  <th scope="col">{t('stats.count')}</th>
                </tr>
              </thead>
              <tbody>
                {days
                  .filter((d) => d.count > 0)
                  .map((d) => (
                    <tr key={d.date}>
                      <td>{d.date}</td>
                      <td>{d.count}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </figure>
      )}
      <p className="field-hint">{t('stats.note')}</p>
    </div>
  )
}
