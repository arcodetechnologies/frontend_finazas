import { useCallback, useRef, useState } from 'react'
import {
  anularTrabajo,
  eliminarTrabajo,
  guardarTrabajo,
  obtenerSiguienteCodigo,
} from '../api/trabajosApi'
import { puedeAnularTrabajo, puedeEliminarTrabajo } from '../types'
import type { GuardarTrabajo, Trabajo } from '../types'

type EditorMode = 'closed' | 'create' | 'view' | 'edit' | 'annul' | 'delete'

export function useTrabajoEditor(token: string, onSaved: () => void) {
  const [selected, setSelected] = useState<Trabajo | null>(null)
  const [mode, setMode] = useState<EditorMode>('closed')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const busy = useRef(false)

  const sugerirCodigo = useCallback(async () => {
    const { codigoSugerido } = await obtenerSiguienteCodigo(token)
    return codigoSugerido
  }, [token])

  function open(nextMode: EditorMode, trabajo: Trabajo | null) {
    if (busy.current) return
    setSelected(trabajo)
    setMode(nextMode)
    setError('')
    setFeedback('')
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
  function editTrabajo(trabajo: Trabajo) {
    if (trabajo.estado !== 'Anulado') open('edit', trabajo)
  }
  function openAnnul(trabajo: Trabajo) {
    if (puedeAnularTrabajo(trabajo)) open('annul', trabajo)
  }
  function openDelete(trabajo: Trabajo) {
    if (puedeEliminarTrabajo(trabajo)) open('delete', trabajo)
  }

  async function handleSave(data: GuardarTrabajo) {
    if (!begin()) return
    try {
      const editing = mode === 'edit' && selected !== null
      const trabajo = await guardarTrabajo(token, data, editing ? selected.id : undefined)
      setSelected(trabajo)
      saved(
        editing ? 'Los datos del trabajo se actualizaron.' : 'Trabajo registrado correctamente.',
      )
    } finally {
      finish()
    }
  }
  async function handleAnular(motivo: string) {
    if (!selected || !begin()) return
    try {
      const trabajo = await anularTrabajo(token, selected.id, motivo.trim())
      setSelected(trabajo)
      saved('El trabajo quedó anulado y conserva todo su historial.')
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo anular el trabajo.',
      )
    } finally {
      finish()
    }
  }
  async function handleDelete() {
    if (!selected || !begin()) return
    try {
      await eliminarTrabajo(token, selected.id)
      setSelected(null)
      saved('Trabajo eliminado correctamente.')
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo eliminar el trabajo.',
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
    isBusy,
    sugerirCodigo,
    close,
    newTrabajo: () => open('create', null),
    selectTrabajo: (trabajo: Trabajo) => open('view', trabajo),
    editTrabajo,
    openAnnul,
    openDelete,
    handleSave,
    handleAnular,
    handleDelete,
  }
}

export type TrabajoEditorState = ReturnType<typeof useTrabajoEditor>
