import { useState } from 'react'
import { useRecordEditor } from '../../../shared/hooks/useRecordEditor'
import { ApiError } from '../../../shared/api/httpClient'
import { cambiarEstadoCliente, eliminarCliente, guardarCliente } from '../api/clientesApi'
import type { Cliente, GuardarCliente } from '../types'
type EditorMode = 'closed' | 'create' | 'view' | 'edit' | 'status' | 'delete'

export function useClienteEditor(token: string, onSaved: () => void) {
  const editor = useRecordEditor<Cliente, EditorMode>(onSaved)
  const [hasHistory, setHasHistory] = useState(false)
  const { selected, mode } = editor
  function open(next: EditorMode, cliente: Cliente | null) {
    if (editor.open(next, cliente)) setHasHistory(false)
  }
  async function handleSave(data: GuardarCliente) {
    const editing = mode === 'edit' && selected !== null
    await editor.run(
      async () => {
        editor.setSelected(await guardarCliente(token, data, editing ? selected.id : undefined))
      },
      editing ? 'Los datos del cliente se actualizaron.' : 'Cliente agregado correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }
  async function handleStatusChange() {
    if (!selected) return
    await editor.run(
      async () => {
        editor.setSelected(await cambiarEstadoCliente(token, selected.id, !selected.activo))
      },
      selected.activo
        ? 'Cliente desactivado. Su información se conserva.'
        : 'El cliente está activo de nuevo.',
    )
  }
  async function handleDelete() {
    if (!selected) return
    await editor.run(
      async () => {
        await eliminarCliente(token, selected.id)
        editor.setSelected(null)
      },
      'Cliente eliminado correctamente.',
      {
        onError: (error) => setHasHistory(error instanceof ApiError && error.status === 409),
      },
    )
  }
  return {
    ...editor,
    hasHistory,
    selectCliente: (cliente: Cliente) => open('view', cliente),
    newCliente: () => open('create', null),
    startEdit: (cliente: Cliente) => open('edit', cliente),
    requestStatus: (cliente: Cliente) => open('status', cliente),
    requestDelete: (cliente: Cliente) => open('delete', cliente),
    handleSave,
    handleStatusChange,
    handleDelete,
  }
}
export type ClienteEditorState = ReturnType<typeof useClienteEditor>
