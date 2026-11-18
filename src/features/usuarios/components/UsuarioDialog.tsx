import { useDialogForm } from '../../../shared/hooks/useDialogForm'
import { ActionButton } from '../../../shared/ui/ActionButton'
import { EditorModal } from '../../../shared/ui/EditorModal'
import { ConfirmarAccion } from '../../finanzas/components/ConfirmarAccion'
import { DetalleFinanciero } from '../../finanzas/components/DetalleFinanciero'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { Campo } from '../../finanzas/components/CamposFinancieros'
import { formatearFecha } from '../../../shared/format/fechas'
import { UsuarioForm } from '../UsuarioForm'
import type { Rol } from '../types'
import type { UsuarioEditorState } from '../hooks/useUsuarioEditor'

export function UsuarioDialog({
  editor,
  actorId,
  roles,
  rolesError,
  rolesLoading,
  onRetryRoles,
}: {
  editor: UsuarioEditorState
  actorId: string
  roles: Rol[]
  rolesError?: string
  rolesLoading?: boolean
  onRetryRoles: () => void
}) {
  const [formPending, setFormPending] = useDialogForm(editor)
  const { mode, selected } = editor
  if (mode === 'closed') return null
  const editando = mode === 'create' || mode === 'edit' || mode === 'extra'
  const busy = editor.isBusy || formPending
  const title =
    mode === 'create'
      ? 'Nuevo usuario'
      : mode === 'edit'
        ? 'Editar usuario'
        : mode === 'extra'
          ? 'Restablecer contraseña'
          : mode === 'estado'
            ? selected?.activo
              ? 'Desactivar acceso'
              : 'Activar acceso'
            : 'Datos del usuario'

  function cerrar() {
    if (!formPending) editor.close()
  }

  return (
    <EditorModal
      editor={editor}
      title={title}
      description={
        editando
          ? 'Completa los datos y revisa los permisos antes de guardar.'
          : mode === 'estado'
            ? 'Revisa este cambio de acceso antes de continuar.'
            : 'Datos de acceso y permisos del usuario.'
      }
      busy={busy}
      onClose={cerrar}

      returnFocusId="nuevo-registro"
    >
      {(mode === 'create' || mode === 'edit') &&
        (rolesError ? (
          <div role="alert">
            <p>{rolesError}</p>
            <button type="button" className="button-secondary" onClick={onRetryRoles}>
              Reintentar roles
            </button>
          </div>
        ) : rolesLoading ? (
          <p role="status">Cargando roles…</p>
        ) : (
          <UsuarioForm
            key={editor.formKey}
            roles={roles}
            usuario={mode === 'edit' ? (selected ?? undefined) : undefined}
            actorId={actorId}
            onSave={editor.handleSave}
            onCancel={cerrar}
            onPendingChange={setFormPending}
          />
        ))}
      {mode === 'extra' && selected && (
        <OperacionForm
          label="Confirmar nueva contraseña"
          hint="La contraseña anterior dejará de funcionar y se cerrarán todas las sesiones de esta persona."
          onCancel={cerrar}
          onPendingChange={setFormPending}
          onSubmit={async (data) => {
            const password = String(data.get('newPassword') ?? '')
            if (new TextEncoder().encode(password).byteLength > 72)
              throw new Error('La contraseña supera 72 bytes.')
            await editor.handleReset(password)
          }}
        >
          <Campo name="newPassword" label="Nueva contraseña *">
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              required
              minLength={12}
              maxLength={72}
              autoComplete="new-password"
              data-modal-autofocus
            />
          </Campo>
        </OperacionForm>
      )}
      {mode === 'estado' && selected && (
        <ConfirmarAccion
          message={
            <>
              ¿Quieres {selected.activo ? 'desactivar' : 'activar'} el acceso de{' '}
              <strong>{selected.nombreCompleto}</strong>?
            </>
          }
          hint={
            selected.activo
              ? 'La persona dejará de iniciar sesión. Su historial de operaciones se conserva.'
              : 'La persona podrá volver a iniciar sesión con su contraseña vigente.'
          }
          confirmLabel={selected.activo ? 'Sí, desactivar acceso' : 'Sí, activar acceso'}
          busy={editor.isBusy}
          error={editor.error}
          onConfirm={() => void editor.handleEstado()}
          onClose={cerrar}
        />
      )}
      {mode === 'view' && selected && (
        <>
          <DetalleFinanciero
            title={selected.nombreCompleto}
            fields={[
              { label: 'Correo', value: selected.email },
              { label: 'Rol', value: selected.rol },
              { label: 'Acceso', value: selected.activo ? 'Activo' : 'Inactivo' },
              { label: 'Creado', value: formatearFecha(selected.fechaCreacion) },
            ]}
          />
          <p className="gestion-hint">
            Admin gestiona usuarios y anulaciones. User consulta y registra las operaciones diarias.
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={cerrar}
              data-modal-autofocus
            >
              Cerrar
            </button>
            <ActionButton
              tone="edit"
              icon="edit"
              type="button"
              onClick={() => editor.editUsuario(selected)}
            >
              Editar usuario
            </ActionButton>
            {selected.id !== actorId && (
              <button
                type="button"
                className="button-secondary"
                onClick={() => editor.requestReset(selected)}
              >
                Restablecer contraseña
              </button>
            )}
            {selected.id !== actorId && (
              <button
                type="button"
                className={selected.activo ? 'financiero-button-danger' : 'button-secondary'}
                onClick={() => editor.requestEstado(selected)}
              >
                {selected.activo ? 'Desactivar acceso' : 'Activar acceso'}
              </button>
            )}
          </div>
        </>
      )}
    </EditorModal>
  )
}
