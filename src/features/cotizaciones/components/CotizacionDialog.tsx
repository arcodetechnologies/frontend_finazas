import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { useState } from 'react'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { CotizacionDocumento } from './CotizacionDocumento'
import { referenciaCotizacion } from '../documentoCotizacion'
import { descargarPdf } from '../../reportes/descargarPdf'
import { CotizacionForm } from '../CotizacionForm'
import type { CotizacionEditorState } from '../hooks/useCotizacionEditor'

export function CotizacionDialog({
  editor,
  token,
}: {
  editor: CotizacionEditorState
  token: string
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const { mode, selected } = editor
  if (mode === 'closed') return null

  function cerrar() {
    if (!formPending) editor.close()
  }

  async function download() {
    if (!selected || downloading) return
    setDownloading(true)
    setDownloadError('')
    try {
      await descargarPdf(
        token,
        `/reportes/cotizaciones/${selected.id}.pdf`,
        `${referenciaCotizacion(selected)}-PIS.pdf`,
      )
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'No se pudo descargar.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <EditorModal
      editor={editor}
      title={mode === 'create' ? 'Nueva cotización' : 'Detalle de la cotización'}
      description={
        mode === 'create'
          ? 'Prepara un presupuesto con varios servicios y descárgalo para tu cliente.'
          : 'Servicios cotizados, totales y documento para el cliente.'
      }
      busy={editor.isBusy || formPending || downloading}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
      size="wide"
    >
      {mode === 'create' ? (
        <CotizacionForm
          key={editor.formKey}
          token={token}
          onSave={editor.handleSave}
          onCancel={cerrar}
          onPendingChange={setFormPending}
        />
      ) : selected ? (
        <>
          <CotizacionDocumento cotizacion={selected} />
          {selected.notasInternas && (
            <p className="gestion-hint">Notas internas: {selected.notasInternas}</p>
          )}
          {downloadError && (
            <p className="form-error" role="alert">
              {downloadError}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={cerrar}
              data-modal-autofocus
            >
              Cerrar
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={downloading}
              onClick={() => void download()}
            >
              {downloading ? 'Preparando…' : 'Descargar cotización PDF'}
            </button>
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
