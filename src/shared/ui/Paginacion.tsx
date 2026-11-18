import './Paginacion.css'
export function Paginacion({
  page,
  totalPages,
  onChange,
  disabled = false,
}: {
  page: number
  totalPages: number
  onChange: (page: number) => void
  disabled?: boolean
}) {
  return (
    <div className="gestion-pagination">
      <span>
        Página {page} de {Math.max(1, totalPages)}
      </span>
      <div>
        <button
          type="button"
          className="button-secondary"
          aria-label="Página anterior"
          disabled={disabled || page <= 1}
          onClick={() => onChange(page - 1)}
        >
          ←
        </button>
        <button
          type="button"
          className="button-secondary"
          aria-label="Página siguiente"
          disabled={disabled || page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          →
        </button>
      </div>
    </div>
  )
}
