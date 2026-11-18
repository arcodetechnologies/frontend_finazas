import { ActionButton } from '../shared/ui/ActionButton'
import { useCallback } from 'react'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { apiRequest } from '../shared/api/httpClient'
import { isUsuario, isRol } from '../features/usuarios/types'
import { useUsuarioEditor } from '../features/usuarios/hooks/useUsuarioEditor'
import { UsuarioDialog } from '../features/usuarios/components/UsuarioDialog'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'

export function UsuariosPage() {
  const { session } = useAuth()
  if (session?.user.rol !== 'Admin')
    return (
      <PaginaFinanciera
        title="Usuarios y roles"
        description="Esta sección requiere una cuenta administradora."
      >
        <p>Tu cuenta conserva acceso a las operaciones diarias autorizadas.</p>
      </PaginaFinanciera>
    )
  return <AdministracionUsuarios actorId={session.user.id} token={session.accessToken} />
}

function AdministracionUsuarios({ actorId, token }: { actorId: string; token: string }) {
  const directory = useDirectorioFinanciero(token, '/usuarios', isUsuario)
  const editor = useUsuarioEditor(token, directory, () => {})
  const roles = useRemoteData(
    useCallback(
      async (signal: AbortSignal) => {
        const body = await apiRequest('/usuarios/roles', { accessToken: token, signal })
        if (!Array.isArray(body) || !body.every(isRol))
          throw new Error('No se pudo leer el catálogo de roles.')
        return body
      },
      [token],
    ),
  )

  return (
    <PaginaFinanciera
      title="Usuarios y roles"
      description="Administra el acceso y los permisos de quienes utilizan el sistema."
      newLabel="Nuevo usuario"
      onNew={editor.newUsuario}
      notice={editor.feedback}
    >
      <DirectorioFinanciero
        directory={directory}
        estados={['Activo', 'Inactivo']}
        selectedId={editor.selected?.id}
        onSelect={editor.selectUsuario}
        onEdit={editor.editUsuario}
        disabled={editor.isBusy}
        resumen={false}
        ariaLabel="Directorio de usuarios"
        columns={[
          {
            label: 'Usuario',
            kind: 'primary',
            value: (r) => (
              <>
                {r.nombreCompleto}
                <small>{r.email}</small>
              </>
            ),
          },
          { label: 'Rol', value: (r) => r.rol },
          { label: 'Estado', kind: 'status', value: (r) => (r.activo ? 'Activo' : 'Inactivo') },
        ]}
        acciones={(r) =>
          r.id === actorId ? null : (
            <>
              <ActionButton
                icon="lock"

                type="button"
                aria-label={`Restablecer contraseña de ${r.nombreCompleto}`}
                aria-haspopup="dialog"
                disabled={editor.isBusy}
                onClick={() => editor.requestReset(r)}
              >
                Restablecer contraseña
              </ActionButton>
              <ActionButton
                icon="power"
                tone={r.activo ? 'warning' : 'positive'}

                type="button"
                aria-label={`${r.activo ? 'Desactivar' : 'Activar'} acceso de ${r.nombreCompleto}`}
                aria-haspopup="dialog"
                disabled={editor.isBusy}
                onClick={() => editor.requestEstado(r)}
              >
                {r.activo ? 'Desactivar acceso' : 'Activar acceso'}
              </ActionButton>
            </>
          )
        }
      />
      <UsuarioDialog
        editor={editor}
        actorId={actorId}
        roles={roles.data ?? []}
        rolesError={roles.error}
        rolesLoading={roles.isLoading}
        onRetryRoles={roles.reload}
      />
    </PaginaFinanciera>
  )
}
