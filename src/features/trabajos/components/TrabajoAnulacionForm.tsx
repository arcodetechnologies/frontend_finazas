import { useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import type { TrabajoEditorState } from '../hooks/useTrabajoEditor'

export function TrabajoAnulacionForm({ editor }: { editor: TrabajoEditorState }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!motivo.trim()) {
      setError('Indica el motivo de la anulación.')
      return
    }
    setError('')
    await editor.handleAnular(motivo)
  }
  return (
    <form className="trabajo-confirmation" onSubmit={submit} aria-busy={editor.isBusy} noValidate>
      <span className="trabajo-confirm-icon">
        <Icon name="power" size={26} />
      </span>
      <p>
        ¿Quieres anular <strong>{editor.selected?.codigoTrabajo}</strong> de{' '}
        <strong>{editor.selected?.nombreCliente}</strong>?
      </p>
      <p className="trabajo-confirm-help">
        Se conservará todo su historial. El trabajo dejará de sumar a los importes facturados y por
        cobrar y ya no se podrá editar.
      </p>
      <div className="field-group">
        <label htmlFor="trabajo-motivo-anulacion">Motivo de la anulación *</label>
        <textarea
          id="trabajo-motivo-anulacion"
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
          maxLength={500}
          rows={3}
          required
          disabled={editor.isBusy}
          placeholder="Explica por qué se anula este trabajo"
        />
      </div>
      {(error || editor.error) && (
        <p className="form-error" role="alert">
          {error || editor.error}
        </p>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="button-secondary"
          disabled={editor.isBusy}
          onClick={editor.close}
          data-modal-autofocus
        >
          Cancelar
        </button>
        <button type="submit" className="trabajo-button-warning" disabled={editor.isBusy}>
          {editor.isBusy ? 'Anulando…' : 'Confirmar anulación'}
        </button>
      </div>
    </form>
  )
}
