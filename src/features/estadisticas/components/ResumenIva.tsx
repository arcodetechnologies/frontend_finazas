import { useId, useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/httpClient'
import { formatearMoneda } from '../../../shared/format/colones'
import { formatearFechaHora } from '../../../shared/format/fechas'
import { Modal } from '../../../shared/ui/Modal'
import { StatCards } from '../../../shared/ui/StatCards'
import { reiniciarContadorIva, type ResumenFinanciero } from '../api/estadisticasApi'
import './ResumenIva.css'

export function ResumenIva({
  token,
  isAdmin,
  summary,
  isLoading,
  error,
  onRefresh,
  onReset,
}: {
  token: string
  isAdmin: boolean
  summary: ResumenFinanciero | null
  isLoading: boolean
  error: string
  onRefresh: () => void
  onReset: (result: ResumenFinanciero) => void
}) {
  const [confirmacion, setConfirmacion] = useState<{ corte: string | null; texto: string } | null>(
    null,
  )
  const confirmacionId = useId()
  const confirmado = confirmacion?.texto.trim().toLowerCase() === 'corte'
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const [resetError, setResetError] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeError, setNoticeError] = useState(false)
  function close() {
    if (!saving.current) setConfirmacion(null)
  }
  async function reset() {
    if (!confirmacion || !confirmado || saving.current) return
    saving.current = true
    setBusy(true)
    setResetError('')
    try {
      const result = await reiniciarContadorIva(token, confirmacion.corte, confirmacion.texto)
      onReset(result)
      setConfirmacion(null)
      setNoticeError(false)
      setNotice('Contador de IVA reiniciado. El nuevo período empieza desde este momento.')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'No se pudo reiniciar el contador de IVA.'
      if (e instanceof ApiError && e.status === 409) {
        setConfirmacion(null)
        setNotice(message)
        setNoticeError(true)
        onRefresh()
      } else setResetError(message)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <div className="dashboard-iva">
      <StatCards
        label="Control de IVA"
        isLoading={isLoading}
        error={error}
        onRetry={onRefresh}
        items={[
          {
            label: 'IVA por pagar',
            value: formatearMoneda(summary?.ivaPorPagar ?? 0),
            icon: 'hourglass',
            tone: 'amber',
            format: 'currency',
            detail: summary?.ivaResetAt
              ? `Último corte: ${formatearFechaHora(summary.ivaResetAt)}`
              : 'Desde el inicio; sin cortes anteriores',
            action: isAdmin ? (
              <button
                id="reiniciar-iva"
                type="button"
                className="iva-reset-button"
                aria-label="Reiniciar contador de IVA"
                title="Pagar y reiniciar IVA"
                disabled={isLoading || !!error || !summary || busy}
                onClick={() => {
                  setResetError('')
                  setNotice('')
                  setConfirmacion({ corte: summary?.ivaResetAt ?? null, texto: '' })
                }}
              >
                ↻
              </button>
            ) : undefined,
          },
          {
            label: 'Lo que tengo (sin IVA)',
            value: formatearMoneda(summary?.loQueTengoSinIva ?? 0),
            icon: 'wallet',
            tone: 'green',
            format: 'currency',
            detail: 'Dinero disponible fuera del fondo global de IVA',
          },
        ]}
      />
      {notice && (
        <p
          className={noticeError ? 'iva-notice is-error' : 'iva-notice'}
          role={noticeError ? 'alert' : 'status'}
        >
          {notice}
        </p>
      )}
      {confirmacion && (
        <Modal
          title="Reiniciar contador de IVA"
          onClose={close}
          busy={busy}
          returnFocusId="reiniciar-iva"
        >
          <p>¿Quieres pagar el saldo reservado de IVA y comenzar un nuevo período?</p>
          <p>
            El fondo global de IVA se vaciará y el contador empezará desde la confirmación. Los
            trabajos anteriores conservarán sus importes y seguirán disponibles en el historial.
          </p>
          {resetError && (
            <p className="form-error" role="alert">
              {resetError}
            </p>
          )}
          <div className="iva-confirmacion-campo">
            <label htmlFor={confirmacionId}>Escribe corte para confirmar</label>
            <input
              id={confirmacionId}
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={confirmacion.texto}
              disabled={busy}
              maxLength={20}
              data-modal-autofocus
              onChange={(event) => setConfirmacion({ ...confirmacion, texto: event.target.value })}
            />
          </div>
          <div className="form-actions">
            <button type="button" className="button-secondary" onClick={close} disabled={busy}>
              Cancelar
            </button>
            <button
              type="button"
              className="button-primary"
              onClick={reset}
              disabled={busy || !confirmado}
            >
              {busy ? 'Pagando…' : 'Sí, reiniciar IVA'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
