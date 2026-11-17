import { useCallback, useRef, useState } from 'react'
import { anularTrabajo, guardarTrabajo, obtenerSiguienteCodigo } from '../api/trabajosApi'
import type { GuardarTrabajo, Trabajo } from '../types'

export function useTrabajoEditor(token: string, onSaved: () => void) {
  const [selected, setSelected] = useState<Trabajo | null>(null)
  const [mode, setMode] = useState<'create' | 'view' | 'edit'>('create')
  const [feedback, setFeedback] = useState('')
  const [confirmAnnul, setConfirmAnnul] = useState(false)
  const [annulError, setAnnulError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isAnnulling, setIsAnnulling] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const busy = useRef(false)

  const sugerirCodigo = useCallback(async () => {
    const { codigoSugerido } = await obtenerSiguienteCodigo(token)
    return codigoSugerido
  }, [token])

  function clearMessages() {
    setFeedback('')
    setConfirmAnnul(false)
    setAnnulError('')
  }
  function selectTrabajo(trabajo: Trabajo) {
    if (busy.current) return
    setSelected(trabajo)
    setMode('view')
    clearMessages()
  }
  function newTrabajo() {
    if (busy.current) return
    setSelected(null)
    setMode('create')
    setFormKey((key) => key + 1)
    clearMessages()
  }
  function startEdit() {
    if (busy.current || selected?.estado === 'Anulado') return
    setMode('edit')
    setFormKey((key) => key + 1)
    clearMessages()
  }
  function cancelEdit() {
    if (!busy.current) setMode('view')
  }
  function editTrabajo(trabajo: Trabajo) {
    if (busy.current || trabajo.estado === 'Anulado') return
    setSelected(trabajo)
    setMode('edit')
    setFormKey((key) => key + 1)
    clearMessages()
  }
  function openAnnul(trabajo: Trabajo) {
    if (busy.current || trabajo.estado === 'Anulado' || trabajo.montoAbonado > 0) return
    setSelected(trabajo)
    setMode('view')
    clearMessages()
    setConfirmAnnul(true)
  }

  async function handleSave(data: GuardarTrabajo) {
    if (busy.current) return
    busy.current = true
    setIsSaving(true)
    try {
      const editing = mode === 'edit' && selected !== null
      const trabajo = await guardarTrabajo(token, data, editing ? selected.id : undefined)
      setSelected(trabajo)
      setMode('view')
      setFeedback(
        editing ? 'Los datos del trabajo se actualizaron.' : 'Trabajo registrado correctamente.',
      )
      onSaved()
    } finally {
      busy.current = false
      setIsSaving(false)
    }
  }

  async function handleAnular(motivo: string) {
    if (!selected || busy.current) return
    busy.current = true
    setIsAnnulling(true)
    setAnnulError('')
    try {
      const trabajo = await anularTrabajo(token, selected.id, motivo.trim())
      setSelected(trabajo)
      setConfirmAnnul(false)
      setFeedback('El trabajo quedó anulado y conserva todo su historial.')
      onSaved()
    } catch (requestError) {
      setAnnulError(
        requestError instanceof Error ? requestError.message : 'No se pudo anular el trabajo.',
      )
    } finally {
      busy.current = false
      setIsAnnulling(false)
    }
  }

  return {
    selected,
    mode,
    formKey,
    feedback,
    confirmAnnul,
    annulError,
    isAnnulling,
    isBusy: isSaving || isAnnulling,
    sugerirCodigo,
    selectTrabajo,
    newTrabajo,
    startEdit,
    editTrabajo,
    openAnnul,
    cancelEdit,
    setConfirmAnnul,
    setAnnulError,
    handleSave,
    handleAnular,
  }
}

export type TrabajoEditorState = ReturnType<typeof useTrabajoEditor>
