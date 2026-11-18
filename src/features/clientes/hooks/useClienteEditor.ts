import { useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/httpClient'
import { cambiarEstadoCliente, eliminarCliente, guardarCliente } from '../api/clientesApi'
import type { Cliente, GuardarCliente } from '../types'

type EditorMode = 'closed' | 'create' | 'view' | 'edit' | 'status' | 'delete'

export function useClienteEditor(token: string, onSaved: () => void) {
  const [selected, setSelected] = useState<Cliente | null>(null)
  const [mode, setMode] = useState<EditorMode>('closed')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [hasHistory, setHasHistory] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const busy = useRef(false)

  function open(nextMode: EditorMode, cliente: Cliente | null) {
    if (busy.current) return
    setSelected(cliente)
    setMode(nextMode)
    setFeedback('')
    setError('')
    setHasHistory(false)
    setFormKey((key) => key + 1)
  }
  function close() {
    if (!busy.current) setMode('closed')
  }
  function begin() {
    if (busy.current) return false
    busy.current = true
    setIsBusy(true)
    setError('')
    return true
  }
  function finish() {
    busy.current = false
    setIsBusy(false)
  }
  function saved(message: string) {
    setMode('closed')
    setFeedback(message)
    onSaved()
  }

  async function handleSave(data: GuardarCliente) {
    if (!begin()) return
    try {
      const editing = mode === 'edit' && selected !== null
      const cliente = await guardarCliente(token, data, editing ? selected.id : undefined)
      setSelected(cliente)
      saved(editing ? 'Los datos del cliente se actualizaron.' : 'Cliente agregado correctamente.')
    } finally {
      finish()
    }
  }

  async function handleStatusChange() {
    if (!selected || !begin()) return
    try {
      const cliente = await cambiarEstadoCliente(token, selected.id, !selected.activo)
      setSelected(cliente)
      saved(
        cliente.activo
          ? 'El cliente está activo de nuevo.'
          : 'Cliente desactivado. Su información se conserva.',
      )
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo cambiar el estado.',
      )
    } finally {
      finish()
    }
  }

  async function handleDelete() {
    if (!selected || !begin()) return
    try {
      await eliminarCliente(token, selected.id)
      setSelected(null)
      saved('Cliente eliminado correctamente.')
    } catch (requestError) {
      setHasHistory(requestError instanceof ApiError && requestError.status === 409)
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo eliminar el cliente.',
      )
    } finally {
      finish()
    }
  }

  return {
    selected,
    mode,
    formKey,
    feedback,
    error,
    hasHistory,
    isBusy,
    close,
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
