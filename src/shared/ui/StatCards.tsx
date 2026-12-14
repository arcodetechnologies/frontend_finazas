import { Icon } from './Icon'
import type { IconName } from './Icon'
import type { ReactNode } from 'react'
import './StatCards.css'

export interface StatItem {
  key?: string
  label: string
  value: string | number
  icon: IconName
  tone:
    | 'mint'
    | 'green'
    | 'amber'
    | 'violet'
    | 'blue'
    | 'yellow'
    | 'bcr'
    | 'bac'
    | 'mutual'
    | 'red'
    | 'total'
  detail?: string
  format?: 'currency'
  action?: ReactNode
}
export function StatCards({
  items,
  isLoading,
  error,
  onRetry,
  label = 'Indicadores',
}: {
  items: StatItem[]
  isLoading: boolean
  error?: string
  onRetry?: () => void
  label?: string
}) {
  return (
    <section className="stat-section" aria-label={label} aria-busy={isLoading}>
      <div className="stat-grid">
        {items.map((item) => (
          <article
            className={`stat-card stat-${item.tone}${item.format === 'currency' ? ' stat-currency' : ''}`}
            key={item.key ?? item.label}
          >
            <span className="stat-icon">
              <Icon name={item.icon} size={24} />
            </span>
            <div className="stat-content">
              <div className="stat-card-heading">
                <h2>{item.label}</h2>
                {item.action}
              </div>
              <p className="stat-value">{isLoading || error ? '—' : item.value}</p>
              {item.detail && <small>{item.detail}</small>}
            </div>
          </article>
        ))}
      </div>
      {error && (
        <p className="stat-error">
          {error}{' '}
          {onRetry && (
            <button type="button" className="text-button" onClick={onRetry}>
              Reintentar indicadores
            </button>
          )}
        </p>
      )}
    </section>
  )
}
