import './ListSkeleton.css'

/** Marcador de posición animado mientras llega la primera página de una tabla. */
export function ListSkeleton({
  label,
  rows = 5,
  columns = 4,
}: {
  label: string
  rows?: number
  columns?: number
}) {
  return (
    <div className="list-skeleton" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, row) => (
        <span className="list-skeleton-row" key={row}>
          {Array.from({ length: columns }, (_, column) => (
            <span className="list-skeleton-cell" key={column} />
          ))}
        </span>
      ))}
    </div>
  )
}
