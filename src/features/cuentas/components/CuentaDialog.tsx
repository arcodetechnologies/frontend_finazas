import { ActionButton } from '../../../shared/ui/ActionButton'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { formatearMoneda } from '../../../shared/format/colones'
import { CuentaForm } from './CuentaForm'
import { CuentaMovimientos } from './CuentaMovimientos'
import type { CuentaEditorState } from '../hooks/useCuentaEditor'

export function CuentaDialog({
  editor,
  token,
  isAdmin,
}: {
  editor: CuentaEditorState
  token: string
  isAdmin: boolean
}) {
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editando = mode === 'create' || mode === 'edit'
  const busy = editor.isBusy
  const title =
    mode === 'create'
      ? 'Nueva cuenta'
      : mode === 'edit'
        ? 'Editar cuenta'
        : mode === 'estado'
          ? selected?.activa
            ? 'Desactivar cuenta'
            : 'Activar cuenta'
          : 'Detalle de la cuenta'

  function cerrar() {
    editor.close()
  }

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editando
          ? 'Completa el nombre, el grupo y, si corresponde, el saldo inicial.'
          : mode === 'estado'
            ? 'Revisa este cambio de estado antes de continuar.'
            : 'Saldo y movimientos de esta cuenta.'
      }
      busy={busy}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
      size={mode === 'view' ? 'wide' : 'default'}
    >
      {editando ? (
        <>
          {editor.error && (
            <p className="form-error" role="alert">
              {editor.error}
            </p>
          )}
          <CuentaForm
            key={mode + (selected?.id ?? editor.formKey)}
            cuenta={mode === 'edit' ? (selected ?? undefined) : undefined}
            pending={busy}
            onSave={(nombre, montoInicial, tipoCuenta) =>
              editor.handleSave(nombre, montoInicial, tipoCuenta)
            }
            onCancel={cerrar}
          />
        </>
      ) : mode === 'estado' && selected ? (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres {selected.activa ? 'desactivar' : 'activar'} la cuenta{' '}
              <strong>{selected.nombreCuenta}</strong>?
            </>
          }
          hint={
            selected.activa
              ? 'La cuenta dejará de recibir nuevos pagos. Sus movimientos e historial se conservan.'
              : 'La cuenta volverá a estar disponible para recibir pagos.'
          }
          confirmLabel={selected.activa ? 'Sí, desactivar cuenta' : 'Sí, activar cuenta'}
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={() => void editor.handleEstado()}
          onClose={cerrar}
        />
      ) : selected ? (
        <>
          <DetalleFinanciero
            title={selected.nombreCuenta}
            fields={[
              { label: 'Grupo', value: selected.tipoCuenta ?? 'Sin clasificar' },
              { label: 'Estado', value: selected.activa ? 'Activa' : 'Inactiva' },
              { label: 'Saldo actual', value: formatearMoneda(selected.saldoActual) },
            ]}
          />
          {isAdmin && (
            <div className="gestion-account-actions">
              <ActionButton
                tone="edit"
                icon="edit"
                type="button"
                onClick={() => editor.editCuenta(selected)}
              >
                Editar cuenta
              </ActionButton>
              <button
                type="button"
                className="button-secondary"
                onClick={() => editor.requestEstado(selected)}
              >
                {selected.activa ? 'Desactivar cuenta' : 'Activar cuenta'}
              </button>
            </div>
          )}
          <CuentaMovimientos
            key={selected.id}
            token={token}
            id={selected.id}
            revision={editor.revision}
          />
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={cerrar}
              data-modal-autofocus
            >
              Cerrar
            </button>
          </div>
        </>
      ) : null}
    </EditorModal>
  )
}
