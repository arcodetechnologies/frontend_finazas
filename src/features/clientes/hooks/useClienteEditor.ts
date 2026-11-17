import { useRef, useState } from 'react'
import { cambiarEstadoCliente, guardarCliente } from '../api/clientesApi'
import type { Cliente, GuardarCliente } from '../types'

export function useClienteEditor(token: string, onSaved: () => void) {
  const [selected, setSelected] = useState<Cliente | null>(null)
  const [mode, setMode] = useState<'create' | 'view' | 'edit'>('create')
  const [feedback, setFeedback] = useState('')
  const [confirmStatus, setConfirmStatus] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isChangingStatus, setIsChangingStatus] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [formKey, setFormKey] = useState(0)
  const busy = useRef(false)

  function clearMessages() {
    setFeedback('')
    setConfirmStatus(false)
    setStatusError('')
  }
  function selectCliente(cliente: Cliente) {
    if (busy.current) return
    setSelected(cliente)
    setMode('view')
    clearMessages()
  }
  function newCliente() {
    if (busy.current) return
    setSelected(null)
    setMode('create')
    setFormKey((key) => key + 1)
    clearMessages()
  }
  function startEdit() {
    if (busy.current) return
    setMode('edit')
    setFormKey((key) => key + 1)
    clearMessages()
  }
  function cancelEdit() {
    if (!busy.current) setMode('view')
  }

  async function handleSave(data: GuardarCliente) {
    if (busy.current) return
    busy.current = true
    setIsSaving(true)
    try {
      const editing = mode === 'edit' && selected !== null
      const cliente = await guardarCliente(token, data, editing ? selected.id : undefined)
      setSelected(cliente)
      setMode('view')
      setFeedback(
        editing ? 'Los datos del cliente se actualizaron.' : 'Cliente agregado correctamente.',
      )
      onSaved()
    } finally {
      busy.current = false
      setIsSaving(false)
    }
  }

  async function handleStatusChange() {
    if (!selected || busy.current) return
    busy.current = true
    setIsChangingStatus(true)
    setStatusError('')
    try {
      const cliente = await cambiarEstadoCliente(token, selected.id, !selected.activo)
      setSelected(cliente)
      setConfirmStatus(false)
      setFeedback(
        cliente.activo
          ? 'El cliente está activo de nuevo.'
          : 'Cliente desactivado. Su información se conserva.',
      )
      onSaved()
    } catch (requestError) {
      setStatusError(
        requestError instanceof Error ? requestError.message : 'No se pudo cambiar el estado.',
      )
    } finally {
      busy.current = false
      setIsChangingStatus(false)
    }
  }

  return {
    selected,
    mode,
    formKey,
    feedback,
    confirmStatus,
    statusError,
    isChangingStatus,
    isBusy: isSaving || isChangingStatus,
    selectCliente,
    newCliente,
    startEdit,
    cancelEdit,
    setConfirmStatus,
    setStatusError,
    handleSave,
    handleStatusChange,
  }
}

export type ClienteEditorState = ReturnType<typeof useClienteEditor>
