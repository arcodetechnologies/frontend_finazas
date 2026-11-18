import type { ReactNode } from 'react'
export function DetalleFinanciero({
  title,
  fields,
  children,
  motivo,
}: {
  title: string
  fields: { label: string; value: ReactNode }[]
  children?: ReactNode
  motivo?: string | null
}) {
  return (
    <>
      <h3 className="financial-detail-title">{title}</h3>
      <dl className="gestion-details">
        {fields.map((x) => (
          <div key={x.label}>
            <dt>{x.label}</dt>
            <dd>{x.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      {motivo && <p className="gestion-hint">Motivo de anulación: {motivo}</p>}
      {children}
    </>
  )
}
