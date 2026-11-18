import type { ReactNode } from 'react'
import '../../../pages/FinanzasPage.css'
export function PaginaFinanciera({
  title,
  description,
  children,
  onNew,
  notice,
  newLabel = 'Nuevo registro',
}: {
  title: string
  description: string
  children: ReactNode
  onNew?: () => void
  notice?: string
  newLabel?: string
}) {
  return (
    <main className="dashboard-main financial-main" id="main-content" tabIndex={-1}>
      <header className="gestion-heading">
        <div>
          <p className="eyebrow">GESTIÓN FINANCIERA</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {onNew && (
          <button id="nuevo-registro" className="button-primary" onClick={onNew}>
            + {newLabel}
          </button>
        )}
      </header>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {children}
    </main>
  )
}
