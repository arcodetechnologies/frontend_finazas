import { apiRequest } from '../../../shared/api/httpClient'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { Usuario } from '../types'

export interface GuardarUsuario {
  nombreCompleto: string
  email: string
  rolId: string
  password?: string
  activo?: boolean
}

export function useUsuarioEditor(
  token: string,
  directory: DirectorioFinancieroState<Usuario>,
  onSaved: () => void,
) {
  const editor = useFinancieroEditor<Usuario>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: GuardarUsuario) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      () =>
        apiRequest(editing ? `/usuarios/${editor.selected!.id}` : '/usuarios', {
          accessToken: token,
          method: editing ? 'PUT' : 'POST',
          body: data,
        }),
      editing ? 'Los datos del usuario se actualizaron.' : 'Usuario creado correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleReset(password: string) {
    await editor.run(
      () =>
        apiRequest(`/usuarios/${editor.selected!.id}/password`, {
          accessToken: token,
          method: 'PATCH',
          body: { password },
        }),
      'Contraseña actualizada y sesiones revocadas.',
    )
  }

  async function handleEstado() {
    const usuario = editor.selected!
    await editor.run(
      () =>
        apiRequest(`/usuarios/${usuario.id}`, {
          accessToken: token,
          method: 'PUT',
          body: {
            nombreCompleto: usuario.nombreCompleto,
            email: usuario.email,
            rolId: usuario.rolId,
            activo: !usuario.activo,
          },
        }),
      usuario.activo ? 'Acceso desactivado.' : 'Acceso activado.',
    )
  }

  return {
    ...editor,
    directory,
    newUsuario: () => editor.open('create', null),
    selectUsuario: (usuario: Usuario) => editor.open('view', usuario),
    editUsuario: (usuario: Usuario) => editor.open('edit', usuario),
    requestReset: (usuario: Usuario) => editor.open('extra', usuario),
    requestEstado: (usuario: Usuario) => editor.open('estado', usuario),
    handleSave,
    handleReset,
    handleEstado,
  }
}

export type UsuarioEditorState = ReturnType<typeof useUsuarioEditor>
