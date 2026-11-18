import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from '../../../shared/ui/Icon'

/** Confirmación accesible y reutilizable para anulaciones y cancelaciones financieras. */
export function ConfirmarAccion({
  message,
  hint,
  confirmLabel,
  busy = false,
  error,
  motivo = false,
  danger = false,
  onConfirm,
  onClose,
}: {
  message: ReactNode
  hint?: ReactNode
  confirmLabel: string
  busy?: boolean
  error?: string
  motivo?: boolean
  danger?: boolean
  onConfirm: (motivo: string) => void
  onClose: () => void
}) {
  const [texto, setTexto] = useState('')
  const [localError, setLocalError] = useState('')
  const motifId = useId()
  function confirmar() {
    if (motivo && !texto.trim()) {
      setLocalError('Indica el motivo antes de continuar.')
      return
    }
    setLocalError('')
    onConfirm(texto.trim())
  }
  return (
    <div className="financiero-confirmacion" aria-busy={busy}>
      <span className={`financiero-confirm-icon${danger ? ' is-danger' : ''}`} aria-hidden="true">
        <Icon name={danger ? 'trash' : 'power'} size={26} />
      </span>
      <p>{message}</p>
      {hint && <p className="financiero-confirm-help">{hint}</p>}
      {motivo && (
        <div className="field-group">
          <label htmlFor={motifId}>Motivo de anulación *</label>
          <textarea
            id={motifId}
            value={texto}
            maxLength={250}
            rows={3}
            disabled={busy}
            onChange={(event) => setTexto(event.target.value)}
            data-modal-autofocus
          />
        </div>
      )}
      {(localError || error) && (
        <p className="form-error" role="alert">
          {localError || error}
        </p>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="button-secondary"
          onClick={onClose}
          disabled={busy}
          data-modal-autofocus={motivo ? undefined : true}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={danger ? 'financiero-button-danger' : 'button-primary'}
          onClick={confirmar}
          disabled={busy}
        >
          {busy ? 'Procesando…' : confirmLabel}
        </button>
      </div>
    </div>
  )
}
